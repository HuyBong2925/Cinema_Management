# Copyright (c) 2026, Ngo Van Huy and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from cinema_management.api.inventory_api import make_stock_ledger_entry

class Order(Document):
    def on_submit(self):
        # Trừ tồn kho bắp nước khi đơn hàng được ghi nhận qua Sổ Cái
        for item in self.concessions:
            if item.product:
                product_doc = frappe.get_doc("Product", item.product)
                
                if product_doc.is_combo:
                    # Trừ nguyên liệu con
                    for child in product_doc.combo_items:
                        make_stock_ledger_entry(
                            product_id=child.product,
                            qty_change=-(child.qty * item.quantity),
                            voucher_type="Order",
                            voucher_no=self.name,
                            remarks=f"Bán combo {product_doc.product_name}"
                        )
                else:
                    # Trừ trực tiếp
                    make_stock_ledger_entry(
                        product_id=item.product,
                        qty_change=-item.quantity,
                        voucher_type="Order",
                        voucher_no=self.name,
                        remarks="Bán lẻ tại quầy"
                    )
                
    def on_cancel(self):
        # Hoàn lại tồn kho khi đơn hàng bị hủy qua Sổ Cái
        for item in self.concessions:
            if item.product:
                product_doc = frappe.get_doc("Product", item.product)
                
                if product_doc.is_combo:
                    # Cộng lại nguyên liệu con
                    for child in product_doc.combo_items:
                        make_stock_ledger_entry(
                            product_id=child.product,
                            qty_change=(child.qty * item.quantity),
                            voucher_type="Order",
                            voucher_no=self.name,
                            remarks=f"Hủy đơn, hoàn combo {product_doc.product_name}"
                        )
                else:
                    # Cộng lại trực tiếp
                    make_stock_ledger_entry(
                        product_id=item.product,
                        qty_change=item.quantity,
                        voucher_type="Order",
                        voucher_no=self.name,
                        remarks="Hủy đơn, hoàn hàng bán lẻ"
                    )
                    
        # Hoàn/hủy vé phim và giải phóng ghế
        showtime_name = None
        for t in self.tickets:
            # Lấy bản ghi Ticket trong db và cập nhật status
            frappe.db.set_value("Ticket", t.name, "status", "Refunded")
            
            if t.showtime_seat:
                st_seat = frappe.get_doc("Showtime Seat", t.showtime_seat)
                st_seat.status = "Empty"
                st_seat.locked_by_user = None
                st_seat.locked_until = None
                st_seat.save(ignore_permissions=True)
                showtime_name = st_seat.showtime
                
        # Cập nhật payment_status của Order
        self.payment_status = "Cancelled"
        frappe.db.set_value("Order", self.name, "payment_status", "Cancelled")
        
        # Bắn socket báo cho Frontend biết ghế đã được giải phóng
        if showtime_name:
            frappe.publish_realtime(
                event="seat_status_changed",
                message={
                    "showtime": showtime_name
                }
            )
