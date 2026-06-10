# pyrefly: ignore [missing-import]
import frappe

# pyrefly: ignore [missing-import]
from frappe import _  # pyrefly: ignore [missing-import]


@frappe.whitelist(allow_guest=True)
def get_movies():
    """
    Lấy danh sách toàn bộ phim trong hệ thống
    """
    try:
        # Cập nhật trạng thái tự động trước khi lấy danh sách
        from cinema_management.api.admin_api import auto_update_movie_status
        auto_update_movie_status()

        movies = frappe.get_all(
            "Movie",
            filters={"status": ["in", ["Đang chiếu", "Sắp chiếu"]]},
            fields=[
                "name",
                "title",
                "poster_url",
                "trailer_url",
                "age_restriction",
                "duration",
                "release_date",
                "status",
            ],
            order_by="release_date desc",
        )
        return {"status": "success", "data": movies}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_movies"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi lấy danh sách phim: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def get_movie_reviews(movie_id):
    """
    Lấy danh sách các bình luận của một bộ phim (Client)
    """
    try:
        reviews = frappe.get_all(
            "Movie Review",
            filters={"movie": movie_id, "status": "Approved"},
            fields=["name", "customer_name", "rating", "comment", "review_date"],
            order_by="review_date desc",
        )
        return {"status": "success", "data": reviews}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_movie_reviews"
        )
        frappe.throw(
            _("Lỗi khi tải bình luận: {0}").format(str(e)), frappe.ValidationError
        )


def analyze_review_with_ai(comment_text):
    """
    Phân tích bình luận bằng AI (Gemini) để chống nội dung độc hại
    """
    import os, json, requests

    # Try to find GEMINI_API_KEY in .env
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        env_path = "/Users/ngovanhuy/Cinema_Management/.env"
        if os.path.exists(env_path):
            with open(env_path, "r") as f:
                for line in f:
                    if line.startswith("GEMINI_API_KEY="):
                        api_key = line.strip().split("=", 1)[1]
                        break

    if not api_key:
        return {"is_clean": True, "reason": "No AI Key provided, skipping moderation."}

    prompt = f"""Bạn là một AI kiểm duyệt nội dung cho một trang web rạp chiếu phim.
Hãy phân tích bình luận phim sau đây. 
Nếu bình luận có chứa ngôn từ tục tĩu, chửi thề, xúc phạm, phân biệt đối xử, quảng cáo trái phép, mang tính chất thù địch, HOẶC TIẾT LỘ NỘI DUNG QUAN TRỌNG CỦA PHIM (SPOILER), hoặc là 1 đoạn văn bản không phải đang là bình luận phim, hãy trả về {{"is_clean": false, "reason": "lý do chi tiết (ví dụ: Chứa nội dung spoil tình tiết phim)"}}. 
Nếu bình luận bình thường và an toàn, hãy trả về {{"is_clean": true, "reason": ""}}.
Lưu ý: Chỉ trả về đúng 1 chuỗi JSON hợp lệ, không có markdown hay bất kỳ text nào khác.

Bình luận: "{comment_text}"
"""

    try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
        headers = {"Content-Type": "application/json"}
        data = {"contents": [{"parts": [{"text": prompt}]}]}

        response = requests.post(url, headers=headers, json=data, timeout=10)

        if response.status_code == 200:
            resp_data = response.json()
            text_result = (
                resp_data.get("candidates", [])[0]
                .get("content", {})
                .get("parts", [])[0]
                .get("text", "")
            )

            # Clean up markdown if any
            text_result = text_result.strip()
            if text_result.startswith("```json"):
                text_result = text_result[7:]
            if text_result.startswith("```"):
                text_result = text_result[3:]
            if text_result.endswith("```"):
                text_result = text_result[:-3]

            return json.loads(text_result)
        else:
            # If AI fails, fallback to False to require manual admin review
            return {
                "is_clean": False,
                "reason": f"AI Error API call failed: {response.text}",
            }
    except Exception as e:
        return {"is_clean": False, "reason": f"AI Error Exception: {str(e)}"}


@frappe.whitelist()
def submit_movie_review(movie_id, rating, comment):
    """
    Gửi bình luận mới cho phim
    """
    try:
        if frappe.session.user == "Guest":
            frappe.throw("Vui lòng đăng nhập để bình luận.")

        user = frappe.get_doc("User", frappe.session.user)

        # Check if user is blocked from commenting
        if frappe.db.has_column("User", "block_comments"):
            if frappe.db.get_value("User", frappe.session.user, "block_comments"):
                frappe.throw(
                    "Tài khoản của bạn đã bị chặn tính năng bình luận do vi phạm chính sách cộng đồng."
                )

        # 1. Analyze with AI
        ai_result = analyze_review_with_ai(comment)

        status = "Approved" if ai_result.get("is_clean") else "AI_Flagged"
        ai_analysis = ai_result.get("reason", "")

        # 2. Save Review
        review = frappe.new_doc("Movie Review")
        review.movie = movie_id
        review.customer = user.name
        review.customer_name = user.full_name
        review.rating = int(rating)
        review.comment = comment
        review.status = status
        review.ai_analysis = ai_analysis
        review.review_date = frappe.utils.now_datetime()
        review.insert(ignore_permissions=True)

        return {
            "status": "success",
            "data": {
                "review_id": review.name,
                "review_status": status,
                "is_clean": ai_result.get("is_clean"),
            },
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - submit_movie_review"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi gửi bình luận: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist(allow_guest=True)
def get_showtimes(movie_name):
    """
    Lấy lịch chiếu cho khách hàng theo phim
    """
    try:
        if not movie_name:
            frappe.throw(
                _("Vui lòng cung cấp mã phim (movie_name)."), frappe.ValidationError
            )

        today = frappe.utils.today()
        tomorrow = frappe.utils.add_days(today, 1)
        now_str = frappe.utils.now_datetime().strftime("%Y-%m-%d %H:%M:%S")

        showtimes = frappe.get_all(
            "Showtime",
            filters={
                "movie": movie_name,
                "start_time": [">=", now_str],
            },
            fields=["name", "room", "start_time", "end_time", "base_price"],
            order_by="start_time asc",
        )

        for st in showtimes:
            st["room_name"] = (
                frappe.db.get_value("Cinema Room", st.room, "room_name") or st.room
            )

        return {"status": "success", "data": showtimes}
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_showtimes"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi lấy lịch chiếu: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist(allow_guest=True)
def get_seat_map(showtime_name):
    """
    Lấy sơ đồ ghế và trạng thái (trống, đang giữ, đã bán) của suất chiếu
    """
    try:
        seats = frappe.get_all(
            "Showtime Seat",
            filters={"showtime": showtime_name},
            fields=["name", "seat", "status", "locked_until", "locked_by_user"],
            ignore_permissions=True,
        )

        if not seats:
            frappe.throw(
                _("Không tìm thấy sơ đồ ghế cho suất chiếu này."),
                frappe.ValidationError,
            )

        cinema_seats = frappe.get_all(
            "Cinema Seat", fields=["name", "row_char", "seat_number", "seat_type"]
        )
        c_seat_map = {s.name: s for s in cinema_seats}

        for s in seats:
            c_seat = c_seat_map.get(s.seat)
            if c_seat:
                s.row_char = c_seat.row_char
                s.seat_number = c_seat.seat_number
                s.seat_type = c_seat.seat_type

        seats.sort(key=lambda x: (x.get("row_char", ""), x.get("seat_number", 0)))
        return {"status": "success", "data": seats}
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_seat_map"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tải sơ đồ ghế: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist(allow_guest=True)
def get_movie_details(movie_name):
    """
    Lấy thông tin chi tiết phim (Khách hàng)
    """
    try:
        if not movie_name:
            frappe.throw(
                _("Vui lòng cung cấp mã phim (movie_name)."), frappe.ValidationError
            )

        if not frappe.db.exists("Movie", movie_name):
            frappe.throw(_("Không tìm thấy phim này."), frappe.ValidationError)

        movie = frappe.get_doc("Movie", movie_name)
        return {
            "status": "success",
            "data": {
                "name": movie.name,
                "title": movie.title,
                "poster_url": movie.poster_url,
                "trailer_url": movie.trailer_url,
                "age_restriction": movie.age_restriction,
                "duration": movie.duration,
                "release_date": movie.release_date,
                "status": movie.status,
                "description": movie.description,
                "language": movie.language,
            },
        }
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_movie_details"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi lấy thông tin phim: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist(allow_guest=True)
def get_products():
    """
    Lấy danh sách các sản phẩm (Bắp, nước)
    """
    try:
        products = frappe.get_all(
            "Product",
            fields=["name", "product_name", "price", "stock_quantity", "is_combo"],
        )
        for p in products:
            if p.is_combo:
                p.combo_items = frappe.get_all(
                    "Product Bundle Item",
                    filters={"parent": p.name},
                    fields=["product", "qty"],
                )
            else:
                p.combo_items = []
        return {"status": "success", "data": products}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_products"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tải danh sách bắp nước: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def create_order(
    showtime_name, seats, products=None, applied_voucher=None, points_used=0
):
    """
    Tạo đơn hàng/vé mới cho khách
    """
    import json

    try:
        if isinstance(seats, str):
            seats = json.loads(seats)
        if isinstance(products, str):
            products = json.loads(products)

        if not seats:
            frappe.throw(_("Vui lòng chọn ít nhất 1 ghế."), frappe.ValidationError)

        showtime = frappe.get_doc("Showtime", showtime_name)
        total_price = 0

        order = frappe.new_doc("Order")
        order.customer = frappe.session.user
        order.order_date = frappe.utils.now_datetime()
        order.payment_status = "Pending"

        for seat_name in seats:
            st_seat = frappe.get_doc("Showtime Seat", seat_name)
            if st_seat.status not in ["Empty", "Booking"]:
                frappe.throw(_("Ghế đã được đặt hoặc khóa."), frappe.ValidationError)

            if (
                st_seat.status == "Booking"
                and st_seat.locked_by_user != frappe.session.user
            ):
                frappe.throw(_("Ghế đã được đặt hoặc khóa."), frappe.ValidationError)

            st_seat.status = "Reserved"
            st_seat.locked_by_user = frappe.session.user
            st_seat.save(ignore_permissions=True)

            frappe.publish_realtime(
                event="seat_status_changed",
                message={
                    "showtime": showtime_name,
                    "seat_id": seat_name,
                    "status": "Reserved",
                },
                room=f"task_progress:showtime_{showtime_name}",
            )

            c_seat = frappe.get_doc("Cinema Seat", st_seat.seat)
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

        discount = 0
        if applied_voucher:
            v_res = validate_voucher(applied_voucher, total_price)
            if v_res.get("status") == "success":
                discount += v_res.get("discount")
                order.applied_voucher = applied_voucher
            else:
                frappe.throw(v_res.get("message"))

        if points_used:
            points_used = int(points_used)
            user_doc = frappe.get_doc("User", frappe.session.user)
            if user_doc.loyalty_points < points_used:
                frappe.throw("Không đủ điểm tích luỹ")

            point_discount = points_used * 1000
            discount += point_discount
            order.points_used = points_used

        order.discount_amount = discount
        final_price = max(0, total_price - discount)
        order.total_price = final_price

        order.insert(ignore_permissions=True)

        return {
            "status": "success",
            "data": {"order_id": order.name, "total_price": final_price},
        }
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - create_order"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tạo đơn hàng: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def cancel_my_pending_orders(showtime_name=None):
    """
    Hủy các đơn hàng đang chờ thanh toán của người dùng
    """
    try:
        if not frappe.session.user or frappe.session.user == "Guest":
            return {"status": "success", "message": "Not logged in"}

        filters = {
            "customer": frappe.session.user,
            "payment_status": "Pending",
            "docstatus": 1,
        }

        orders = frappe.get_all("Order", filters=filters, fields=["name"])

        cancelled_count = 0
        for o in orders:
            order_doc = frappe.get_doc("Order", o.name)
            # Check if the order belongs to this showtime (by checking the first ticket)
            if showtime_name and order_doc.tickets:
                first_ticket_seat = frappe.db.get_value(
                    "Showtime Seat", order_doc.tickets[0].showtime_seat, "showtime"
                )
                if first_ticket_seat != showtime_name:
                    continue

            # Cancel the order
            frappe.db.set_value("Order", o.name, "payment_status", "Cancelled")

            # Free up the seats
            for t in order_doc.tickets:
                frappe.db.set_value("Showtime Seat", t.showtime_seat, "status", "Empty")

            frappe.db.commit()
            cancelled_count += 1

        return {"status": "success", "cancelled": cancelled_count}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(),
            title="Cinema API - cancel_my_pending_orders",
        )
        return {"status": "error", "message": str(e)}


@frappe.whitelist(allow_guest=True)
def get_showtime_info(showtime_name):
    """
    Lấy thông tin tóm tắt của một suất chiếu
    """
    try:
        st = frappe.get_doc("Showtime", showtime_name)
        return {
            "status": "success",
            "data": {
                "name": st.name,
                "base_price": st.base_price,
                "start_time": st.start_time,
                "movie": st.movie,
                "room": st.room,
            },
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_showtime_info"
        )
        return {"status": "error", "message": str(e)}


@frappe.whitelist()
def toggle_seat_lock(showtime_name, seat_id, action):
    """
    Khóa/Mở khóa giữ chỗ (Hold Seat) qua WebSockets
    """
    try:
        if not frappe.session.user or frappe.session.user == "Guest":
            return {"status": "error", "message": "Not logged in"}

        st_seat = frappe.get_doc("Showtime Seat", seat_id)
        if st_seat.showtime != showtime_name:
            return {"status": "error", "message": "Ghế không thuộc suất chiếu này."}

        if action == "lock":
            if st_seat.status != "Empty":
                return {"status": "error", "message": "Ghế đã được người khác chọn."}
            st_seat.status = "Booking"
            st_seat.locked_by_user = frappe.session.user
            st_seat.save(ignore_permissions=True)

            frappe.publish_realtime(
                event="seat_status_changed",
                message={
                    "showtime": showtime_name,
                    "seat_id": seat_id,
                    "status": "Booking",
                },
                room=f"task_progress:showtime_{showtime_name}",
            )
            frappe.db.commit()
            return {"status": "success", "message": "Locked"}

        elif action == "unlock":
            if (
                st_seat.status == "Booking"
                and st_seat.locked_by_user == frappe.session.user
            ):
                st_seat.status = "Empty"
                st_seat.locked_by_user = None
                st_seat.save(ignore_permissions=True)

                frappe.publish_realtime(
                    event="seat_status_changed",
                    message={
                        "showtime": showtime_name,
                        "seat_id": seat_id,
                        "status": "Empty",
                    },
                    room=f"task_progress:showtime_{showtime_name}",
                )
                frappe.db.commit()
                return {"status": "success", "message": "Unlocked"}
            return {"status": "error", "message": "Không thể bỏ chọn ghế này."}

    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - toggle_seat_lock"
        )
        return {"status": "error", "message": str(e)}


@frappe.whitelist()
def release_my_seat_locks(showtime_name):
    """
    Nhả các ghế đang bị giữ của người dùng
    """
    try:
        if not frappe.session.user or frappe.session.user == "Guest":
            return {"status": "success"}

        seats = frappe.get_all(
            "Showtime Seat",
            filters={
                "showtime": showtime_name,
                "status": "Booking",
                "locked_by_user": frappe.session.user,
            },
            fields=["name"],
        )

        for s in seats:
            frappe.db.set_value("Showtime Seat", s.name, "status", "Empty")
            frappe.db.set_value("Showtime Seat", s.name, "locked_by_user", None)
            frappe.publish_realtime(
                event="seat_status_changed",
                message={
                    "showtime": showtime_name,
                    "seat_id": s.name,
                    "status": "Empty",
                },
                room=f"task_progress:showtime_{showtime_name}",
            )

        frappe.db.commit()
        return {"status": "success"}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - release_my_seat_locks"
        )
        return {"status": "error", "message": str(e)}


@frappe.whitelist()
def get_my_tickets():
    """
    Lấy lịch sử mua vé của khách hàng
    """
    try:
        orders = frappe.get_all(
            "Order",
            filters={"customer": frappe.session.user, "payment_status": "Paid"},
            fields=["name", "order_date"],
        )

        tickets = []
        for o in orders:
            order_doc = frappe.get_doc("Order", o.name)
            if not order_doc.tickets:
                continue

            try:
                first_ticket = order_doc.tickets[0]
                if not frappe.db.exists("Showtime Seat", first_ticket.showtime_seat):
                    continue

                st_seat = frappe.get_doc("Showtime Seat", first_ticket.showtime_seat)
                showtime = frappe.get_doc("Showtime", st_seat.showtime)
                movie = frappe.get_doc("Movie", showtime.movie)

                seats_list = []
                total_price = 0
                for t in order_doc.tickets:
                    if frappe.db.exists("Showtime Seat", t.showtime_seat):
                        st_seat_link = frappe.get_doc("Showtime Seat", t.showtime_seat)
                        c_seat = frappe.get_doc("Cinema Seat", st_seat_link.seat)
                        seats_list.append(f"{c_seat.row_char}{c_seat.seat_number}")
                    total_price += t.ticket_price

                tickets.append(
                    {
                        "order_id": o.name,
                        "order_date": o.order_date,
                        "movie_title": movie.title,
                        "showtime_date": showtime.start_time,
                        "seats": ", ".join(seats_list),
                        "qr_code": o.name,
                        "price": total_price,
                        "ticket_count": len(seats_list),
                    }
                )
            except Exception as inner_e:
                # Log error but don't break the whole list
                frappe.log_error(f"Error processing order {o.name}: {str(inner_e)}")
                continue

        tickets.sort(key=lambda x: x["order_date"], reverse=True)
        return {"status": "success", "data": tickets}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_my_tickets"
        )
        frappe.throw(_("Đã xảy ra lỗi khi lấy danh sách vé."), frappe.ValidationError)


@frappe.whitelist()
def validate_voucher(code, subtotal):
    """
    Kiểm tra tính hợp lệ của mã giảm giá áp dụng
    """
    try:
        code = code.strip()
        subtotal = float(subtotal)

        v_name = frappe.db.get_value("Cinema Voucher", {"code": code}, "name")
        if not v_name:
            return {"status": "error", "message": "Mã voucher không tồn tại"}

        voucher = frappe.get_doc("Cinema Voucher", v_name)

        if not voucher.is_active:
            return {"status": "error", "message": "Voucher không hoạt động"}

        if (
            voucher.expiry_date
            and frappe.utils.getdate(voucher.expiry_date) < frappe.utils.getdate()
        ):
            return {"status": "error", "message": "Voucher đã hết hạn"}

        if voucher.max_usage > 0 and voucher.usage_count >= voucher.max_usage:
            return {"status": "error", "message": "Voucher đã hết lượt sử dụng"}

        if subtotal < voucher.min_spend:
            return {
                "status": "error",
                "message": f"Đơn hàng tối thiểu để dùng voucher này là {voucher.min_spend:,.0f}đ",
            }

        if voucher.discount_type == "Fixed Amount":
            discount = voucher.discount_amount
        else:
            discount = subtotal * (voucher.discount_amount / 100.0)

        if discount > subtotal:
            discount = subtotal

        return {"status": "success", "discount": discount}
    except frappe.DoesNotExistError:
        return {"status": "error", "message": "Mã voucher không tồn tại"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@frappe.whitelist()
def get_my_profile():
    """
    Lấy thông tin cá nhân và điểm tích lũy (Loyalty) của khách hàng
    """
    if not frappe.session.user or frappe.session.user == "Guest":
        return {"status": "error", "message": "Not logged in"}
    user = frappe.get_doc("User", frappe.session.user)
    return {
        "status": "success",
        "data": {
            "loyalty_points": user.loyalty_points,
            "loyalty_tier": user.loyalty_tier,
        },
    }


@frappe.whitelist(allow_guest=True)
def get_cinemas():
    """
    Lấy danh sách các cụm rạp
    """
    try:
        cinemas = frappe.get_all(
            "Cinema",
            fields=["name", "cinema_name", "address"],
            order_by="cinema_name asc",
        )
        return {"status": "success", "data": cinemas}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@frappe.whitelist(allow_guest=True)
def get_active_vouchers():
    """
    Lấy danh sách mã giảm giá đang hoạt động
    """
    try:
        vouchers = frappe.get_all(
            "Cinema Voucher",
            filters={"is_active": 1},
            fields=[
                "name",
                "code",
                "discount_type",
                "discount_amount",
                "min_spend",
                "expiry_date",
                "max_usage",
                "usage_count",
            ],
            order_by="creation desc",
        )

        valid_vouchers = []
        for v in vouchers:
            if (
                v.expiry_date
                and frappe.utils.getdate(v.expiry_date) < frappe.utils.getdate()
            ):
                continue
            if v.max_usage > 0 and v.usage_count >= v.max_usage:
                continue
            valid_vouchers.append(v)

        return {"status": "success", "data": valid_vouchers}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@frappe.whitelist(allow_guest=True)
def get_notifications():
    """
    Lấy danh sách thông báo của người dùng
    """
    try:
        notifications = frappe.get_all(
            "Cinema Notification",
            fields=["name", "title", "message", "type", "creation"],
            order_by="creation desc",
            limit=20,
        )
        return {"status": "success", "data": notifications}
    except Exception as e:
        return {"status": "error", "message": str(e)}
