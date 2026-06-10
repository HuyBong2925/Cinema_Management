# pyrefly: ignore [missing-import]
import frappe
from frappe import _  # pyrefly: ignore [missing-import]


@frappe.whitelist()
def get_inventory_status():
    """
    Lấy trạng thái tồn kho hiện tại
    """
    try:
        products = frappe.get_all(
            "Product",
            fields=[
                "name",
                "product_name",
                "price",
                "stock_quantity",
                "min_stock_alert",
                "is_combo",
            ],
        )
        return {"status": "success", "data": products}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_inventory_status"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tải danh sách tồn kho: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def submit_receipt(supplier, items):
    """
    Tạo phiếu nhập kho (Inventory Receipt)
    """
    import json

    try:
        if isinstance(items, str):
            items = json.loads(items)

        if not items:
            frappe.throw("Vui lòng thêm ít nhất 1 mặt hàng để nhập kho!")

        # 1. Tạo phiếu nhập kho (Inventory Receipt)
        receipt = frappe.new_doc("Inventory Receipt")
        receipt.supplier = supplier
        receipt.receipt_date = frappe.utils.today()
        receipt.status = "Completed"

        for item in items:
            receipt.append(
                "items",
                {
                    "product": item.get("product_id"),
                    "quantity": item.get("quantity"),
                    "unit_price": item.get("unit_price"),
                    "amount": float(item.get("quantity", 0))
                    * float(item.get("unit_price", 0)),
                    # Hạn sử dụng (expiry_date) và Lô (batch_number) bị bỏ qua tự động
                },
            )

        # Lưu và submit
        receipt.insert(ignore_permissions=True)
        receipt.submit()

        # 2. Cập nhật số lượng tồn kho (stock_quantity) vào bảng Product qua Sổ Cái
        for item in items:
            product_id = item.get("product_id")
            qty = int(item.get("quantity", 0))

            make_stock_ledger_entry(
                product_id=product_id,
                qty_change=qty,
                voucher_type="Inventory Receipt",
                voucher_no=receipt.name,
                remarks="Nhập kho từ nhà cung cấp",
            )

        return {"status": "success", "data": {"receipt_id": receipt.name}}

    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - submit_receipt"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tạo phiếu nhập kho: {0}").format(str(e)),
            frappe.ValidationError,
        )


def make_stock_ledger_entry(
    product_id, qty_change, voucher_type, voucher_no, remarks=""
):
    """
    Tạo bút toán kho (Ledger) để ghi nhận thay đổi số lượng
    """
    # 1. Lấy tồn kho hiện tại
    current_stock = frappe.db.get_value("Product", product_id, "stock_quantity") or 0
    new_stock = current_stock + qty_change

    # 2. Cập nhật lại tồn kho vào bảng Product
    frappe.db.set_value("Product", product_id, "stock_quantity", new_stock)

    # 3. Ghi dữ liệu vào Sổ Cái Kho (Stock Ledger Entry)
    sle = frappe.new_doc("Stock Ledger Entry")
    sle.product = product_id
    sle.posting_date = frappe.utils.now_datetime()
    sle.voucher_type = voucher_type
    sle.voucher_no = voucher_no
    sle.qty_change = qty_change
    sle.stock_balance = new_stock
    sle.remarks = remarks
    sle.insert(ignore_permissions=True)


@frappe.whitelist()
def submit_issue(reason, items):
    """
    Tạo phiếu xuất kho (Inventory Issue)
    """
    import json

    try:
        if isinstance(items, str):
            items = json.loads(items)

        if not items:
            frappe.throw("Vui lòng thêm ít nhất 1 mặt hàng để xuất kho!")

        issue = frappe.new_doc("Inventory Issue")
        issue.reason = reason
        issue.issue_date = frappe.utils.today()
        issue.status = "Completed"

        for item in items:
            issue.append(
                "items",
                {"product": item.get("product_id"), "quantity": item.get("quantity")},
            )

        issue.insert(ignore_permissions=True)
        issue.submit()

        for item in items:
            product_id = item.get("product_id")
            qty = int(item.get("quantity", 0))

            make_stock_ledger_entry(
                product_id=product_id,
                qty_change=-qty,
                voucher_type="Inventory Issue",
                voucher_no=issue.name,
                remarks=f"Xuất kho nội bộ: {reason}",
            )

        return {"status": "success", "data": {"issue_id": issue.name}}
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - submit_issue"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tạo phiếu xuất kho: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def submit_audit(items):
    """
    Tạo phiếu kiểm kê kho định kỳ
    """
    import json

    try:
        if isinstance(items, str):
            items = json.loads(items)

        if not items:
            frappe.throw("Vui lòng thêm ít nhất 1 mặt hàng để kiểm kê!")

        audit = frappe.new_doc("Inventory Audit")
        audit.audit_date = frappe.utils.today()
        audit.status = "Pending Approval"

        for item in items:
            product_id = item.get("product_id")
            actual_qty = int(item.get("actual_quantity", 0))
            system_qty = (
                frappe.db.get_value("Product", product_id, "stock_quantity") or 0
            )

            audit.append(
                "items",
                {
                    "product": product_id,
                    "system_quantity": system_qty,
                    "actual_quantity": actual_qty,
                    "discrepancy_reason": item.get("discrepancy_reason", ""),
                },
            )

        audit.insert(ignore_permissions=True)
        # Note: Do not create Stock Ledger Entries here. They will be created when Admin approves.

        return {"status": "success", "data": {"audit_id": audit.name}}
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - submit_audit"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tạo phiếu kiểm kê: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def get_stock_ledger(product_id=None):
    """
    Lấy lịch sử giao dịch kho (Stock Ledger)
    """
    try:
        filters = {}
        if product_id:
            filters["product"] = product_id

        ledger = frappe.get_all(
            "Stock Ledger Entry",
            filters=filters,
            fields=[
                "name",
                "product",
                "posting_date",
                "voucher_type",
                "voucher_no",
                "qty_change",
                "stock_balance",
                "remarks",
                "creation",
            ],
            order_by="creation desc",
        )

        # Attach product name for display
        for row in ledger:
            row["product_name"] = frappe.db.get_value(
                "Product", row.product, "product_name"
            )

        return {"status": "success", "data": ledger}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_stock_ledger"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi lấy sổ cái: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def get_inventory_forecast(days=14):
    """
    Dự báo tồn kho dựa trên tốc độ tiêu thụ
    """
    try:
        from frappe.utils import add_days, today  # pyrefly: ignore [missing-import]

        days = int(days)
        start_date = add_days(today(), -days)

        # 1. Get raw products and their current balance
        products = frappe.get_all(
            "Product",
            filters={"is_combo": 0},
            fields=["name", "product_name", "stock_quantity", "min_stock_alert"],
        )

        # 2. Get consumption over past N days
        consumption_data = frappe.db.sql(
            """
            SELECT product, SUM(ABS(qty_change)) as total_consumed
            FROM `tabStock Ledger Entry`
            WHERE voucher_type IN ('Order', 'Inventory Issue')
              AND qty_change < 0
              AND posting_date >= %s
            GROUP BY product
        """,
            (start_date,),
            as_dict=True,
        )

        consumption_map = {d.product: d.total_consumed for d in consumption_data}

        # 3. Calculate metrics
        forecast = []
        for p in products:
            consumed = consumption_map.get(p.name, 0)
            avg_daily = consumed / float(days) if days > 0 else 0

            # Prevent division by zero
            if avg_daily > 0:
                days_remaining = p.stock_quantity / avg_daily
            else:
                days_remaining = 9999  # Safe/Unknown

            forecast.append(
                {
                    "product_id": p.name,
                    "product_name": p.product_name,
                    "current_stock": p.stock_quantity,
                    "min_stock_alert": p.min_stock_alert,
                    "avg_daily_consumption": round(avg_daily, 2),
                    "days_remaining": (
                        round(days_remaining, 1) if days_remaining != 9999 else "N/A"
                    ),
                }
            )

        return {"status": "success", "data": forecast}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_inventory_forecast"
        )
        frappe.throw(
            _("Lỗi khi tính toán dự báo: {0}").format(str(e)), frappe.ValidationError
        )


@frappe.whitelist()
def generate_restock_proposal(warning_days=7, target_days=14):
    """
    Gợi ý tự động số lượng cần nhập thêm
    """
    try:
        warning_days = float(warning_days)
        target_days = float(target_days)

        forecast_res = get_inventory_forecast(days=14)
        forecast_data = forecast_res.get("data", [])

        proposal_items = []
        for item in forecast_data:
            days_rem = item["days_remaining"]
            if days_rem != "N/A" and days_rem <= warning_days:
                avg_daily = item["avg_daily_consumption"]
                current_stock = item["current_stock"]

                # We want to have enough stock for target_days
                target_stock = target_days * avg_daily
                suggested_qty = target_stock - current_stock

                if suggested_qty > 0:
                    proposal_items.append(
                        {
                            "product_id": item["product_id"],
                            "product_name": item["product_name"],
                            "suggested_qty": int(round(suggested_qty)),
                        }
                    )

        return {"status": "success", "data": proposal_items}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(),
            title="Cinema API - generate_restock_proposal",
        )
        frappe.throw(
            _("Lỗi khi tạo đề xuất nhập hàng: {0}").format(str(e)),
            frappe.ValidationError,
        )
