# pyrefly: ignore [missing-import]
import frappe
from cinema_management.api.email_utils import send_ticket_email


@frappe.whitelist()
def check_in_order(qr_code):
    """
    Quét mã QR để Check-in vé cho khách
    """
    try:
        if not qr_code:
            frappe.local.response["http_status_code"] = 400
            return {"status": "error", "message": "Mã vé không hợp lệ!"}

        if not frappe.db.exists("Order", qr_code):
            frappe.local.response["http_status_code"] = 400
            return {
                "status": "error",
                "message": "Mã vé không hợp lệ hoặc không tồn tại!",
            }

        order_doc = frappe.get_doc("Order", qr_code)

        if order_doc.payment_status != "Paid":
            frappe.local.response["http_status_code"] = 400
            return {"status": "error", "message": "Đơn hàng này chưa được thanh toán!"}

        if not order_doc.tickets:
            frappe.local.response["http_status_code"] = 400
            return {"status": "error", "message": "Đơn hàng không có vé phim!"}

        if order_doc.tickets[0].status == "CheckedIn":
            # Idempotency: Nếu vé vừa mới được check in trong vòng 10 giây (do quét đúp frontend), coi như thành công!
            from frappe.utils import time_diff_in_seconds, now_datetime  # pyrefly: ignore [missing-import]

            if time_diff_in_seconds(now_datetime(), order_doc.tickets[0].modified) > 10:
                frappe.local.response["http_status_code"] = 400
                return {
                    "status": "error",
                    "message": "Vé này ĐÃ ĐƯỢC SỬ DỤNG trước đó!",
                }

        seats_list = []
        first_ticket = order_doc.tickets[0]
        st_seat = frappe.get_doc("Showtime Seat", first_ticket.showtime_seat)
        showtime = frappe.get_doc("Showtime", st_seat.showtime)
        movie = frappe.get_doc("Movie", showtime.movie)

        for t in order_doc.tickets:
            s_seat_link = frappe.get_doc("Showtime Seat", t.showtime_seat)
            c_seat = frappe.get_doc("Cinema Seat", s_seat_link.seat)
            seats_list.append(f"{c_seat.row_char}{c_seat.seat_number}")

            # Cập nhật trực tiếp db thay vì gọi save() trên parent
            frappe.db.set_value("Ticket", t.name, "status", "CheckedIn")

        concessions_list = []
        if hasattr(order_doc, "concessions"):
            for c in order_doc.concessions:
                prod = frappe.get_doc("Product", c.product)
                concessions_list.append(f"{c.quantity}x {prod.product_name}")

        frappe.db.commit()

        return {
            "status": "success",
            "message": "Vé hợp lệ!",
            "data": {
                "movie": movie.title,
                "room": frappe.db.get_value("Cinema Room", showtime.room, "room_name")
                or showtime.room,
                "start_time": showtime.start_time,
                "seats": ", ".join(seats_list),
                "customer": order_doc.customer,
                "foods": concessions_list,
            },
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - check_in_order"
        )
        frappe.local.response["http_status_code"] = 500
        return {"status": "error", "message": f"Đã xảy ra lỗi hệ thống: {str(e)}"}


@frappe.whitelist()
def get_pos_showtimes(date=None):
    """
    Lấy lịch chiếu dành cho màn hình thu ngân (POS)
    """
    from frappe.utils import today  # pyrefly: ignore [missing-import]

    if not date:
        date = today()

    showtimes = frappe.get_all(
        "Showtime",
        filters={"start_time": ["between", [f"{date} 00:00:00", f"{date} 23:59:59"]]},
        fields=["name", "movie", "room", "start_time", "end_time", "base_price"],
        order_by="start_time asc",
        ignore_permissions=True,
    )

    for st in showtimes:
        movie_doc = frappe.get_doc("Movie", st.movie)
        st["movie_title"] = movie_doc.title
        st["poster_url"] = movie_doc.poster_url

        # Fetch room name
        room_doc = frappe.get_doc("Cinema Room", st.room)
        st["room"] = room_doc.room_name

        # Calculate seats
        seats = frappe.get_all(
            "Showtime Seat",
            filters={"showtime": st.name},
            fields=["status"],
            ignore_permissions=True,
        )
        st["total_seats"] = len(seats)
        st["available_seats"] = len([s for s in seats if s.status == "Empty"])

    return {"status": "success", "data": showtimes}


@frappe.whitelist()
def create_pos_order(showtime_id, selected_seats, concessions="[]"):
    """
    Tạo đơn hàng trực tiếp tại quầy POS
    """
    import json

    try:
        seats = json.loads(selected_seats)
        products = json.loads(concessions)

        if not seats:
            frappe.throw("Vui lòng chọn ít nhất 1 ghế")

        showtime = frappe.get_doc("Showtime", showtime_id)
        room = frappe.get_doc("Cinema Room", showtime.room)

        total_price = 0
        order = frappe.new_doc("Order")
        order.customer = (
            frappe.session.user if frappe.session.user != "Administrator" else "Guest"
        )
        order.staff_in_charge = frappe.session.user
        order.order_date = frappe.utils.today()
        order.payment_method = "Thanh toán trực tiếp"
        order.payment_status = "Paid"

        seat_labels = []

        for seat_name in seats:
            st_seat = frappe.get_doc("Showtime Seat", seat_name)
            if st_seat.status not in ["Empty", "Booking"]:
                frappe.throw(f"Ghế đã có người đặt, vui lòng chọn ghế khác!")

            if (
                st_seat.status == "Booking"
                and st_seat.locked_by_user
                and st_seat.locked_by_user != frappe.session.user
            ):
                frappe.throw(f"Ghế đang được người khác giữ chỗ!")

            st_seat.status = "Reserved"
            st_seat.save(ignore_permissions=True)

            c_seat = frappe.get_doc("Cinema Seat", st_seat.seat)
            seat_labels.append(f"{c_seat.row_char}{c_seat.seat_number}")

            ticket_price = showtime.base_price
            if c_seat.seat_type == "VIP":
                ticket_price += 20000
            elif c_seat.seat_type == "Sweetbox":
                ticket_price += 40000

            order.append(
                "tickets",
                {
                    "showtime_seat": seat_name,
                    "ticket_price": ticket_price,
                    "status": "Valid",
                    "qr_code": frappe.generate_hash()[:10],
                },
            )
            total_price += ticket_price

        if products:
            for prod in products:
                prod_doc = frappe.get_doc("Product", prod.get("name"))
                qty = prod.get("quantity", 1)
                order.append(
                    "concessions",
                    {
                        "product": prod_doc.name,
                        "quantity": qty,
                        "price": prod_doc.price,
                    },
                )
                total_price += prod_doc.price * qty

        order.total_price = total_price
        order.final_amount = total_price

        order.insert(ignore_permissions=True)
        order.submit()
        frappe.db.commit()

        # Trigger email if customer
        if order.customer and order.customer != "Guest":
            try:
                send_ticket_email(order.name)
            except Exception as e:
                frappe.log_error(f"Lỗi gửi email vé POS: {str(e)}", "Email Error")

        movie_doc = frappe.get_doc("Movie", showtime.movie)

        return {
            "status": "success",
            "data": {
                "order_id": order.name,
                "movie_title": movie_doc.title,
                "room_name": room.name,
                "start_time": showtime.start_time,
                "seats": ", ".join(seat_labels),
                "total_price": total_price,
            },
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - create_pos_order"
        )
        frappe.throw(f"Đã xảy ra lỗi khi tạo đơn hàng: {str(e)}")


@frappe.whitelist()
def get_pos_orders(date=None):
    """
    Lấy danh sách đơn hàng đã bán tại quầy
    """
    from frappe.utils import today  # pyrefly: ignore [missing-import]

    if not date:
        date = today()

    orders = frappe.get_all(
        "Order",
        filters={
            "order_date": ["between", [f"{date} 00:00:00", f"{date} 23:59:59"]],
            "staff_in_charge": frappe.session.user,
        },
        fields=[
            "name",
            "customer",
            "total_price",
            "final_amount",
            "order_date",
            "payment_status",
            "staff_in_charge",
        ],
        order_by="creation desc",
        limit_page_length=50,
        ignore_permissions=True,
    )

    # Lấy thông tin chi tiết (vé, bắp nước)
    for o in orders:
        tickets = frappe.get_all(
            "Ticket",
            filters={"parent": o.name},
            fields=["name"],
            ignore_permissions=True,
        )
        o["ticket_count"] = len(tickets)

        concessions = frappe.get_all(
            "Order Detail Product",
            filters={"parent": o.name},
            fields=["product", "quantity"],
            ignore_permissions=True,
        )
        c_list = []
        for c in concessions:
            p_name = frappe.db.get_value("Product", c.product, "product_name")
            c_list.append(f"{c.quantity}x {p_name}")
        o["concession_desc"] = ", ".join(c_list)

    return {"status": "success", "data": orders}


@frappe.whitelist()
def cancel_pos_order(order_id):
    """
    Hủy đơn hàng tại quầy POS
    """
    try:
        # Lấy thông tin order (bỏ qua quyền)
        import frappe.permissions  # pyrefly: ignore [missing-import]

        order = frappe.get_doc("Order", order_id)

        # Security check: chỉ cho phép hủy đơn của chính mình
        if (
            order.staff_in_charge != frappe.session.user
            and frappe.session.user != "Administrator"
        ):
            frappe.throw("Bạn không có quyền hủy đơn hàng của người khác.")

        if order.payment_status == "Cancelled":
            frappe.throw("Đơn hàng này đã bị hủy rồi.")

        # Bypass permissions for cancel
        order.flags.ignore_permissions = True

        if order.docstatus == 0:
            order.submit()

        order.cancel()

        return {
            "status": "success",
            "message": "Hủy đơn hàng thành công. Đã hoàn ghế và bắp nước.",
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - cancel_pos_order"
        )
        frappe.throw(f"Không thể hủy đơn hàng: {str(e)}")


@frappe.whitelist()
def toggle_maintenance_seat(showtime_seat_id):
    """
    Khóa ghế bị hỏng/cần bảo trì trong phòng chiếu
    """
    try:
        seat = frappe.get_doc("Showtime Seat", showtime_seat_id)

        # Chỉ có Staff POS mới được đổi trạng thái
        roles = frappe.get_roles(frappe.session.user)
        if "Staff POS" not in roles and "System Manager" not in roles:
            frappe.throw("Chỉ nhân viên quầy mới có quyền thao tác.")

        if seat.status in ["Reserved", "Booking"]:
            frappe.throw("Không thể bảo trì ghế đang được giữ hoặc đã bán.")

        if seat.status == "Maintenance":
            seat.status = "Empty"
        else:
            seat.status = "Maintenance"

        seat.save(ignore_permissions=True)
        frappe.db.commit()

        # Báo cho frontend cập nhật
        frappe.publish_realtime(
            event="seat_status_changed",
            message={
                "showtime": seat.showtime,
                "seat_id": seat.name,
                "status": seat.status,
            },
        )

        return {
            "status": "success",
            "message": f"Đã chuyển ghế sang trạng thái {seat.status}",
            "new_status": seat.status,
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - toggle_maintenance_seat"
        )
        frappe.throw(f"Không thể thao tác ghế: {str(e)}")


@frappe.whitelist()
def get_shift_summary(date=None):
    """
    Lấy báo cáo tổng kết ca làm việc của thu ngân
    """
    if not date:
        date = frappe.utils.nowdate()

    try:
        user = frappe.session.user
        orders = frappe.get_all(
            "Order",
            filters={
                "order_date": ["between", [f"{date} 00:00:00", f"{date} 23:59:59"]],
                "staff_in_charge": user,
                "payment_status": "Paid",
                "docstatus": 1,
            },
            fields=["name", "total_price", "final_amount"],
        )

        total_revenue = sum(
            [max(o.final_amount or 0, o.total_price or 0) for o in orders]
        )
        total_orders = len(orders)

        # Lấy chi tiết vé
        total_tickets = 0
        if orders:
            order_names = [o.name for o in orders]
            tickets = frappe.get_all(
                "Ticket",
                filters={
                    "parent": ["in", order_names],
                    "parenttype": "Order",
                    "status": ["!=", "Refunded"],
                },
                fields=["name"],
            )
            total_tickets = len(tickets)

        # Lấy chi tiết bắp nước
        total_concessions = 0
        if orders:
            concessions = frappe.get_all(
                "Order Detail Product",
                filters={"parent": ["in", order_names], "parenttype": "Order"},
                fields=["quantity"],
            )
            total_concessions = sum([c.quantity for c in concessions])

        return {
            "status": "success",
            "data": {
                "total_orders": total_orders,
                "total_revenue": total_revenue,
                "total_tickets": total_tickets,
                "total_concessions": total_concessions,
                "date": date,
            },
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_shift_summary"
        )
        frappe.throw(f"Lỗi thống kê ca làm việc: {str(e)}")


@frappe.whitelist()
def submit_shift_report():
    """
    Chốt ca và gửi báo cáo doanh thu ca làm việc
    """
    try:
        user = frappe.session.user

        # Lấy summary
        summary = get_shift_summary()
        if summary.get("status") == "error":
            frappe.throw(summary.get("message"))

        data = summary.get("data")

        doc = frappe.get_doc(
            {
                "doctype": "POS Shift Report",
                "staff": user,
                "shift_date": data.get("date"),
                "total_orders": data.get("total_orders"),
                "total_revenue": data.get("total_revenue"),
                "total_tickets": data.get("total_tickets"),
                "total_concessions": data.get("total_concessions"),
                "status": "Submitted",
            }
        )
        doc.insert(ignore_permissions=True)
        doc.submit()

        return {"status": "success", "message": "Nộp báo cáo thành công!"}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - submit_shift_report"
        )
        frappe.throw(f"Lỗi nộp báo cáo ca làm việc: {str(e)}")
