# pyrefly: ignore [missing-import]
import frappe

# pyrefly: ignore [missing-import]
from frappe import _  # pyrefly: ignore [missing-import]
import os
import requests  # pyrefly: ignore [missing-import]

# pyrefly: ignore [missing-import]
from dotenv import load_dotenv  # pyrefly: ignore [missing-import]


@frappe.whitelist()
def fetch_tmdb_movie(tmdb_id):
    """
    Đồng bộ dữ liệu phim và poster từ API của TMDB
    """
    try:
        env_path = os.path.join(frappe.utils.get_bench_path(), "..", "..", ".env")
        load_dotenv(env_path)

        api_key = os.environ.get("TMDB_API_KEY")
        if not api_key:
            frappe.throw("Không tìm thấy TMDB_API_KEY trong cấu hình hệ thống")

        url = f"https://api.themoviedb.org/3/movie/{tmdb_id}?language=vi-VN&api_key={api_key}"
        response = requests.get(url, timeout=10, verify=False)

        if response.status_code != 200:
            frappe.throw(
                f"Không thể lấy dữ liệu từ TMDB (Mã lỗi: {response.status_code}). Vui lòng kiểm tra lại ID phim."
            )

        data = response.json()

        poster_url = ""
        if data.get("poster_path"):
            poster_url = f"https://image.tmdb.org/t/p/w500{data.get('poster_path')}"

        return {
            "status": "success",
            "data": {
                "title": data.get("title") or data.get("original_title"),
                "duration": data.get("runtime") or 0,
                "description": data.get("overview") or "",
                "poster_url": poster_url,
                "tmdb_id": data.get("id"),
            },
        }
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(message=frappe.get_traceback(), title="TMDB API Error")
        frappe.throw(f"Lỗi khi kết nối TMDB: {str(e)}")


@frappe.whitelist()
def get_dashboard_stats():
    """
    Lấy các chỉ số thống kê tổng quan cho màn hình Dashboard
    """
    try:
        # Tổng doanh thu
        pos_rev_sql = frappe.db.sql(
            """
            SELECT SUM(total_price) as total_revenue
            FROM `tabOrder`
            WHERE payment_status = 'Paid'
        """,
            as_dict=True,
        )
        total_revenue = (
            pos_rev_sql[0].total_revenue
            if pos_rev_sql and pos_rev_sql[0].total_revenue
            else 0
        )

        # Tổng vé
        tickets = frappe.db.sql(
            """
            SELECT COUNT(name) as total_tickets
            FROM `tabTicket`
            WHERE status IN ('Valid', 'CheckedIn')
        """,
            as_dict=True,
        )
        total_tickets = tickets[0].total_tickets if tickets else 0

        # Tổng phim đang chiếu
        movies = frappe.db.count("Movie", {"status": "Đang chiếu"})

        return {
            "status": "success",
            "data": {
                "total_revenue": total_revenue,
                "total_tickets": total_tickets,
                "active_movies": movies,
            },
        }
    except Exception as e:
        frappe.log_error(
            frappe.get_traceback(), "Admin API Error - get_dashboard_stats"
        )
        return {"status": "error", "message": str(e)}


@frappe.whitelist()
def get_all_shift_reports():
    """
    Lấy danh sách các báo cáo ca làm việc của nhân viên
    """
    if "Cinema Admin" not in frappe.get_roles():
        frappe.throw("Không có quyền truy cập", frappe.PermissionError)

    try:
        reports = frappe.get_all(
            "POS Shift Report",
            fields=[
                "name",
                "staff",
                "shift_date",
                "total_orders",
                "total_tickets",
                "total_concessions",
                "total_revenue",
                "status",
                "verified_by",
                "verified_at",
                "creation",
            ],
            order_by="creation desc",
        )

        # Lấy tên nhân viên
        for r in reports:
            if r.staff:
                r.staff_name = (
                    frappe.db.get_value("User", r.staff, "full_name") or r.staff
                )
            if r.verified_by:
                r.verified_by_name = (
                    frappe.db.get_value("User", r.verified_by, "full_name")
                    or r.verified_by
                )

        return {"status": "success", "data": reports}
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Admin API - get_all_shift_reports")
        return {"status": "error", "message": str(e)}


@frappe.whitelist()
def verify_shift_report(report_id):
    """
    Xác nhận và duyệt báo cáo ca làm việc
    """
    if "Cinema Admin" not in frappe.get_roles():
        frappe.throw("Không có quyền truy cập", frappe.PermissionError)

    try:
        doc = frappe.get_doc("POS Shift Report", report_id)
        if doc.status == "Verified":
            return {"status": "error", "message": "Báo cáo này đã được duyệt trước đó!"}

        frappe.db.set_value(
            "POS Shift Report",
            report_id,
            {
                "status": "Verified",
                "verified_by": frappe.session.user,
                "verified_at": frappe.utils.now_datetime(),
            },
        )
        frappe.db.commit()

        return {"status": "success", "message": "Đã duyệt báo cáo chốt ca thành công!"}
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Admin API - verify_shift_report")
        return {"status": "error", "message": str(e)}


@frappe.whitelist()
def get_movies():
    """
    Lấy danh sách toàn bộ phim trong hệ thống
    """
    auto_update_movie_status()
    movies = frappe.get_all(
        "Movie",
        fields=[
            "name",
            "title",
            "duration",
            "age_restriction",
            "status",
            "poster_url",
            "trailer_url",
            "description",
        ],
        order_by="creation desc",
    )
    return {"status": "success", "data": movies}


@frappe.whitelist()
def add_movie(payload):
    """
    Thêm một bộ phim mới vào cơ sở dữ liệu
    """
    import json

    try:
        data = json.loads(payload) if isinstance(payload, str) else payload

        doc = frappe.get_doc(
            {
                "doctype": "Movie",
                "title": data.get("title"),
                "duration": data.get("duration", 0),
                "age_restriction": data.get("age_restriction", "P"),
                "poster_url": data.get("poster_url"),
                "trailer_url": data.get("trailer_url"),
                "status": data.get("status", "Sắp chiếu"),
            }
        )
        if data.get("tmdb_id"):
            doc.tmdb_id = data.get("tmdb_id")
        if data.get("description"):
            doc.description = data.get("description")

        doc.insert(ignore_permissions=True)
        frappe.db.commit()
        return {"status": "success", "data": {"name": doc.name}}
    except Exception as e:
        frappe.log_error(message=frappe.get_traceback(), title="Cinema API - add_movie")
        frappe.throw(_("Lỗi thêm phim: {0}").format(str(e)), frappe.ValidationError)


@frappe.whitelist()
def update_movie(name, payload):
    """
    Cập nhật thông tin chi tiết của một bộ phim
    """
    import json

    try:
        data = json.loads(payload) if isinstance(payload, str) else payload
        doc = frappe.get_doc("Movie", name)

        doc.title = data.get("title", doc.title)
        doc.duration = data.get("duration", doc.duration)
        doc.age_restriction = data.get("age_restriction", doc.age_restriction)
        doc.poster_url = data.get("poster_url", doc.poster_url)
        doc.status = data.get("status", doc.status)
        doc.trailer_url = data.get("trailer_url", doc.trailer_url)
        if "description" in data:
            doc.description = data.get("description")

        doc.save(ignore_permissions=True)
        frappe.db.commit()
        return {"status": "success"}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - update_movie"
        )
        frappe.throw(_("Lỗi cập nhật phim: {0}").format(str(e)), frappe.ValidationError)


@frappe.whitelist()
def delete_movie(name):
    """
    Xóa một bộ phim khỏi hệ thống
    """
    try:
        linked_showtimes = frappe.db.count("Showtime", {"movie": name})
        if linked_showtimes > 0:
            frappe.throw("Không thể xóa phim này vì đã có suất chiếu liên kết.")

        frappe.delete_doc("Movie", name, ignore_permissions=True)
        return {"status": "success"}
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.throw(str(e))


@frappe.whitelist()
def get_admin_showtimes():
    """
    Lấy danh sách toàn bộ lịch chiếu (dành cho Admin)
    """
    showtimes = frappe.get_all(
        "Showtime",
        fields=["name", "movie", "room", "start_time", "end_time", "base_price"],
        order_by="start_time desc",
    )
    for st in showtimes:
        st["movie_title"] = frappe.db.get_value("Movie", st.movie, "title")
        st["poster_url"] = frappe.db.get_value("Movie", st.movie, "poster_url")
        st["room_name"] = frappe.db.get_value("Cinema Room", st.room, "room_name")
    return {"status": "success", "data": showtimes}


@frappe.whitelist()
def get_movie_showtimes(movie_name):
    """
    Lấy danh sách suất chiếu của một bộ phim cụ thể
    """
    try:
        showtimes = frappe.get_all(
            "Showtime",
            filters={"movie": movie_name},
            fields=["name", "room", "start_time", "end_time", "base_price"],
            order_by="start_time asc",
        )
        for st in showtimes:
            st["room_name"] = frappe.db.get_value("Cinema Room", st.room, "room_name")
        return {"status": "success", "data": showtimes}
    except Exception as e:
        frappe.throw(str(e))


@frappe.whitelist()
def create_showtime(payload):
    """
    Tạo một suất chiếu mới cho phim
    """
    import json
    from frappe.utils import get_datetime  # pyrefly: ignore [missing-import]

    try:
        data = json.loads(payload) if isinstance(payload, str) else payload

        movie = data.get("movie")
        room = data.get("room")
        start_time_str = data.get("start_time")
        end_time_str = data.get("end_time")
        base_price = data.get("base_price", 0)

        start_time = get_datetime(start_time_str)
        end_time = get_datetime(end_time_str)

        if end_time <= start_time:
            frappe.throw("Thời gian kết thúc phải sau thời gian bắt đầu!")

        # Kiểm tra xung đột (Overlap)
        # overlaps if Existing.start_time < New.end_time AND Existing.end_time > New.start_time
        conflicts = frappe.db.sql(
            """
            SELECT name, start_time, end_time 
            FROM `tabShowtime`
            WHERE room = %s 
              AND start_time < %s 
              AND end_time > %s
        """,
            (room, end_time, start_time),
            as_dict=True,
        )

        if conflicts:
            c = conflicts[0]
            frappe.throw(
                f"Xung đột lịch chiếu! Phòng này đã có suất chiếu từ {c.start_time} đến {c.end_time}."
            )

        # Tạo suất chiếu
        doc = frappe.get_doc(
            {
                "doctype": "Showtime",
                "movie": movie,
                "room": room,
                "start_time": start_time,
                "end_time": end_time,
                "base_price": base_price,
            }
        )
        doc.insert(ignore_permissions=True)

        # Đúc ghế
        room_seats = frappe.get_all(
            "Cinema Seat", filters={"room": room}, fields=["name"]
        )
        count = 0
        for r_seat in room_seats:
            s_doc = frappe.get_doc(
                {
                    "doctype": "Showtime Seat",
                    "showtime": doc.name,
                    "seat": r_seat.name,
                    "status": "Empty",
                }
            )
            s_doc.insert(ignore_permissions=True)
            count += 1

        frappe.db.commit()
        auto_update_movie_status()
        return {
            "status": "success",
            "data": {"name": doc.name, "seats_generated": count},
        }

    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - create_showtime"
        )
        frappe.throw(
            _("Lỗi tạo suất chiếu: {0}").format(str(e)), frappe.ValidationError
        )


@frappe.whitelist()
def get_all_inventory_docs():
    """
    Lấy danh sách các chứng từ kho (nhập, xuất, kiểm kê)
    """
    try:
        receipts = frappe.get_all(
            "Inventory Receipt",
            fields=["name", "supplier", "receipt_date", "status", "creation"],
            order_by="creation desc",
        )
        for r in receipts:
            r["doc_type"] = "Nhập Kho"

        issues = frappe.get_all(
            "Inventory Issue",
            fields=["name", "reason", "issue_date", "status", "creation"],
            order_by="creation desc",
        )
        for i in issues:
            i["doc_type"] = "Xuất Kho"

        audits = frappe.get_all(
            "Inventory Audit",
            fields=["name", "audit_date", "status", "creation"],
            order_by="creation desc",
        )
        for a in audits:
            a["doc_type"] = "Kiểm Kê"

        return {
            "status": "success",
            "data": {"receipts": receipts, "issues": issues, "audits": audits},
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_all_inventory_docs"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tải chứng từ kho: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def get_inventory_doc_details(doc_type, doc_name):
    """
    Lấy thông tin chi tiết của một chứng từ kho
    """
    try:
        dt = ""
        if doc_type == "Nhập Kho":
            dt = "Inventory Receipt"
        elif doc_type == "Xuất Kho":
            dt = "Inventory Issue"
        elif doc_type == "Kiểm Kê":
            dt = "Inventory Audit"
        else:
            frappe.throw("Loại chứng từ không hợp lệ")

        doc = frappe.get_doc(dt, doc_name)

        items = []
        for item in doc.get("items"):
            d = item.as_dict()
            d["product_name"] = (
                frappe.db.get_value("Product", item.product, "product_name")
                or item.product
            )
            items.append(d)

        res = doc.as_dict()
        res["items"] = items

        return {"status": "success", "data": res}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(),
            title="Cinema API - get_inventory_doc_details",
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tải chi tiết chứng từ: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def get_all_reviews():
    """
    Lấy danh sách đánh giá/bình luận của khách hàng
    """
    try:
        reviews = frappe.get_all(
            "Movie Review",
            fields=[
                "name",
                "movie",
                "owner",
                "customer_name",
                "rating",
                "comment",
                "status",
                "ai_analysis",
                "review_date",
            ],
            order_by="review_date desc",
            ignore_permissions=True,
        )
        
        # Thêm tên phim và trạng thái block_comments vào kết quả
        for r in reviews:
            r.movie_title = frappe.db.get_value("Movie", r.movie, "title") or r.movie
            if r.owner and r.owner != "Guest":
                r.block_comments = frappe.db.get_value("User", r.owner, "block_comments") or 0
            else:
                r.block_comments = 0
            
        return {"status": "success", "data": reviews}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_all_reviews"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi tải danh sách bình luận: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def update_review_status(review_id, status):
    """
    Cập nhật trạng thái duyệt của một bình luận
    """
    try:
        if status not in ["Approved", "Pending", "Rejected", "AI_Flagged"]:
            frappe.throw("Trạng thái không hợp lệ.")

        doc = frappe.get_doc("Movie Review", review_id)
        doc.status = status
        doc.save(ignore_permissions=True)

        return {"status": "success", "data": {"review_id": review_id, "status": status}}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - update_review_status"
        )
        frappe.throw(
            _("Đã xảy ra lỗi khi cập nhật trạng thái bình luận: {0}").format(str(e)),
            frappe.ValidationError,
        )


@frappe.whitelist()
def update_showtime(name, payload):
    """
    Cập nhật thông tin của suất chiếu
    """
    import json
    from frappe.utils import get_datetime  # pyrefly: ignore [missing-import]

    try:
        data = json.loads(payload) if isinstance(payload, str) else payload
        doc = frappe.get_doc("Showtime", name)

        start_time = get_datetime(data.get("start_time"))
        end_time = get_datetime(data.get("end_time"))
        base_price = data.get("base_price", doc.base_price)

        if end_time <= start_time:
            frappe.throw("Thời gian kết thúc phải sau thời gian bắt đầu!")

        # Check overlap
        conflicts = frappe.db.sql(
            """
            SELECT name, start_time, end_time 
            FROM `tabShowtime`
            WHERE room = %s 
              AND name != %s
              AND start_time < %s 
              AND end_time > %s
        """,
            (doc.room, name, end_time, start_time),
            as_dict=True,
        )

        if conflicts:
            c = conflicts[0]
            frappe.throw(
                f"Xung đột lịch chiếu! Phòng này đã có suất chiếu từ {c.start_time} đến {c.end_time}."
            )

        doc.start_time = start_time
        doc.end_time = end_time
        doc.base_price = base_price
        doc.save(ignore_permissions=True)
        frappe.db.commit()
        auto_update_movie_status()
        return {"status": "success"}
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - update_showtime"
        )
        frappe.throw(
            _("Lỗi cập nhật suất chiếu: {0}").format(str(e)), frappe.ValidationError
        )


@frappe.whitelist()
def delete_showtime(name):
    """
    Xóa suất chiếu khỏi hệ thống
    """
    try:
        booked_seats = frappe.db.count(
            "Showtime Seat",
            {"showtime": name, "status": ["in", ["Booking", "Reserved"]]},
        )
        if booked_seats > 0:
            frappe.throw("Không thể xóa suất chiếu này vì đã có khách đặt ghế!")

        frappe.db.sql("DELETE FROM `tabShowtime Seat` WHERE showtime = %s", name)
        frappe.delete_doc("Showtime", name, ignore_permissions=True)
        auto_update_movie_status()
        return {"status": "success"}
    except Exception as e:
        frappe.throw(str(e))


@frappe.whitelist()
def clear_movie_showtimes(movie_name):
    """
    Xóa toàn bộ suất chiếu của một bộ phim
    """
    try:
        showtimes = frappe.get_all("Showtime", filters={"movie": movie_name})
        if not showtimes:
            return {
                "status": "success",
                "message": "Phim này hiện không có lịch chiếu nào.",
            }

        count = 0
        for st in showtimes:
            booked_seats = frappe.db.count(
                "Showtime Seat",
                {"showtime": st.name, "status": ["in", ["Booking", "Reserved"]]},
            )
            if booked_seats == 0:
                frappe.db.sql(
                    "DELETE FROM `tabShowtime Seat` WHERE showtime = %s", st.name
                )
                frappe.delete_doc("Showtime", st.name, ignore_permissions=True)
                count += 1

        return {
            "status": "success",
            "message": f"Đã giải phóng {count} suất chiếu chưa có khách đặt của phim.",
        }
    except Exception as e:
        frappe.throw(str(e))


@frappe.whitelist()
def get_analytics_data():
    """
    Lấy dữ liệu phân tích doanh thu và vé bán ra
    """
    from frappe.utils import today, add_days  # pyrefly: ignore [missing-import]

    try:
        # Cashflow last 7 days
        cashflow = []
        for i in range(6, -1, -1):
            d_str = add_days(today(), -i)

            # Orders
            orders = frappe.db.sql(
                """
                SELECT sum(total_price) as total 
                FROM `tabOrder` 
                WHERE CAST(creation AS DATE) = %s AND payment_status = 'Paid'
            """,
                d_str,
                as_dict=True,
            )
            total_rev = orders[0].total if orders and orders[0].total else 0
            cashflow.append(
                {"name": d_str[-2:] + "/" + d_str[5:7], "revenue": total_rev}
            )

        # Top 5 Movies
        top_movies = frappe.db.sql(
            """
            SELECT m.title as name, COUNT(t.name) as value
            FROM `tabTicket` t
            JOIN `tabShowtime Seat` ss ON t.showtime_seat = ss.name
            JOIN `tabShowtime` s ON ss.showtime = s.name
            JOIN `tabMovie` m ON s.movie = m.name
            WHERE t.status IN ('Valid', 'CheckedIn')
            GROUP BY m.name
            ORDER BY value DESC
            LIMIT 5
        """,
            as_dict=True,
        )

        # Seat Occupancy
        occupancy_data = frappe.db.sql(
            """
            SELECT s.name as showtime, 
                   COUNT(ss.name) as total,
                   SUM(CASE WHEN ss.status IN ('Booking', 'Reserved') THEN 1 ELSE 0 END) as booked,
                   s.start_time
            FROM `tabShowtime` s
            JOIN `tabShowtime Seat` ss ON ss.showtime = s.name
            GROUP BY s.name, s.start_time
            ORDER BY booked DESC, s.start_time DESC
            LIMIT 5
        """,
            as_dict=True,
        )

        occupancy = []
        for o in occupancy_data:
            movie_name = frappe.db.get_value("Showtime", o.showtime, "movie")
            real_title = (
                frappe.db.get_value("Movie", movie_name, "title")
                if movie_name
                else o.showtime
            )

            time_str = ""
            if o.start_time:
                from datetime import datetime

                if isinstance(o.start_time, datetime):
                    time_str = o.start_time.strftime("%H:%M")
                else:
                    time_str = (
                        str(o.start_time).split(" ")[1][:5]
                        if " " in str(o.start_time)
                        else ""
                    )

            label = f"{real_title[:10]} ({time_str})"
            occupancy.append(
                {
                    "name": label,
                    "Đã bán": o.booked or 0,
                    "Ghế trống": (o.total or 0) - (o.booked or 0),
                }
            )

        return {
            "status": "success",
            "data": {
                "cashflow": cashflow,
                "top_movies": top_movies,
                "occupancy": occupancy,
            },
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_analytics_data"
        )
        frappe.throw(_("Lỗi tải phân tích: {0}").format(str(e)), frappe.ValidationError)


@frappe.whitelist()
def send_broadcast(title, message, type="info"):
    """
    Gửi thông báo hàng loạt (broadcast) cho người dùng
    """
    try:
        frappe.publish_realtime(
            "global_notification",
            {"title": title, "message": message, "type": type},
            after_commit=True,
        )

        doc = frappe.get_doc(
            {
                "doctype": "Cinema Notification",
                "title": title,
                "message": message,
                "type": type,
            }
        )
        doc.insert(ignore_permissions=True)
        frappe.db.commit()
        return {"status": "success"}
    except Exception as e:
        frappe.throw(str(e))


@frappe.whitelist()
def get_filtered_dashboard_stats(start_date, end_date):
    """
    Lấy chỉ số Dashboard có lọc theo thời gian
    """
    try:
        from frappe.utils import get_datetime  # pyrefly: ignore [missing-import]

        start = get_datetime(start_date).strftime("%Y-%m-%d 00:00:00")
        end = get_datetime(end_date).strftime("%Y-%m-%d 23:59:59")

        pos_rev_sql = frappe.db.sql(
            """
            SELECT SUM(total_price) as total_revenue
            FROM `tabOrder`
            WHERE payment_status = 'Paid' AND creation BETWEEN %s AND %s
        """,
            (start, end),
            as_dict=True,
        )
        total_revenue = (
            pos_rev_sql[0].total_revenue
            if pos_rev_sql and pos_rev_sql[0].total_revenue
            else 0
        )

        tickets_sql = frappe.db.sql(
            """
            SELECT COUNT(name) as total_tickets
            FROM `tabTicket`
            WHERE status IN ('Valid', 'CheckedIn') AND creation BETWEEN %s AND %s
        """,
            (start, end),
            as_dict=True,
        )
        total_tickets = (
            tickets_sql[0].total_tickets
            if tickets_sql and tickets_sql[0].total_tickets
            else 0
        )

        return {
            "status": "success",
            "data": {"total_revenue": total_revenue, "total_tickets": total_tickets},
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_filtered_stats"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def batch_create_showtimes(payload):
    """
    Tạo suất chiếu tự động hàng loạt
    """
    import json

    try:
        data = json.loads(payload) if isinstance(payload, str) else payload
        movie = data.get("movie")
        room = data.get("room")
        dates = data.get("dates", [])
        time_slots = data.get("time_slots", [])
        base_price = data.get("base_price", 60000)

        if not movie or not room or not dates or not time_slots:
            frappe.throw(
                "Vui lòng cung cấp đủ thông tin (movie, room, dates, time_slots)."
            )

        count = 0
        for d in dates:
            for slot in time_slots:
                start_dt_str = f"{d} {slot['start']}:00"
                end_dt_str = f"{d} {slot['end']}:00"

                # Check overlap
                conflicts = frappe.db.sql(
                    """
                    SELECT name FROM `tabShowtime` 
                    WHERE room = %s 
                    AND start_time < %s 
                    AND end_time > %s
                """,
                    (room, end_dt_str, start_dt_str),
                )

                if conflicts:
                    frappe.throw(
                        f"Phòng {room} đã có lịch chiếu trùng lấp vào lúc {start_dt_str} - {end_dt_str}."
                    )

                doc = frappe.new_doc("Showtime")
                doc.movie = movie
                doc.room = room
                doc.start_time = start_dt_str
                doc.end_time = end_dt_str
                doc.base_price = base_price
                doc.insert(ignore_permissions=True)

                # Generate seats
                room_seats = frappe.get_all("Cinema Seat", filters={"room": room})
                for r_seat in room_seats:
                    s_doc = frappe.get_doc(
                        {
                            "doctype": "Showtime Seat",
                            "showtime": doc.name,
                            "seat": r_seat.name,
                            "status": "Empty",
                        }
                    )
                    s_doc.insert(ignore_permissions=True)
                count += 1

        frappe.db.commit()
        return {
            "status": "success",
            "message": f"Tạo thành công {count} suất chiếu và ghế ngồi.",
        }
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - batch_create_showtimes"
        )
        frappe.throw(f"Lỗi tạo lịch chiếu hàng loạt: {str(e)}")


@frappe.whitelist()
def get_cinema_rooms():
    """
    Lấy danh sách các phòng chiếu
    """
    try:
        rooms = frappe.get_all(
            "Cinema Room", fields=["name", "room_name", "screen_type"]
        )
        return {"status": "success", "data": rooms}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_cinema_rooms"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def create_cinema_room(payload):
    """
    Tạo một phòng chiếu mới
    """
    import json

    try:
        data = json.loads(payload) if isinstance(payload, str) else payload
        room_name = data.get("room_name")
        screen_type = data.get("screen_type", "2D")
        total_rows = int(data.get("total_rows", 10))
        seats_per_row = int(data.get("seats_per_row", 10))

        if not room_name:
            frappe.throw("Vui lòng nhập tên phòng chiếu!")

        # Get first Cinema
        cinema = frappe.get_all("Cinema", limit=1)
        if not cinema:
            c = frappe.new_doc("Cinema")
            c.cinema_name = "Cinemasys Default"
            c.insert(ignore_permissions=True)
            cinema_name = c.name
        else:
            cinema_name = cinema[0].name

        doc = frappe.new_doc("Cinema Room")
        doc.cinema = cinema_name
        doc.room_name = room_name
        doc.screen_type = screen_type
        doc.insert(ignore_permissions=True)

        # Generate seats
        import math

        alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
        count = 0

        for i in range(total_rows):
            row_char = alphabet[i] if i < 26 else f"A{alphabet[i-26]}"

            is_sweetbox = i == total_rows - 1
            is_vip = total_rows >= 5 and (
                total_rows // 2 - 1 <= i <= total_rows // 2 + 1
            )

            row_seat_count = seats_per_row
            if is_sweetbox:
                row_seat_count = min(5, math.ceil(seats_per_row / 2))

            for j in range(1, row_seat_count + 1):
                seat_type = "Standard"
                if is_sweetbox:
                    seat_type = "Sweetbox"
                elif is_vip:
                    seat_type = "VIP"

                s = frappe.new_doc("Cinema Seat")
                s.room = doc.name
                s.row_char = row_char
                s.seat_number = j
                s.seat_type = seat_type
                s.insert(ignore_permissions=True)
                count += 1

        frappe.db.commit()
        return {
            "status": "success",
            "message": f"Tạo phòng {room_name} và đúc thành công {count} ghế ngồi.",
        }
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - create_cinema_room"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def update_cinema_room(payload):
    """
    Cập nhật thông tin phòng chiếu (Tên, định dạng)
    """
    import json

    try:
        data = json.loads(payload) if isinstance(payload, str) else payload
        room_id = data.get("room_id")
        room_name = data.get("room_name")
        screen_type = data.get("screen_type")

        if not room_id or not room_name:
            frappe.throw("Thiếu thông tin phòng chiếu!")

        doc = frappe.get_doc("Cinema Room", room_id)
        doc.room_name = room_name
        if screen_type:
            doc.screen_type = screen_type

        # Ensure the linked Cinema exists, otherwise re-assign
        if not frappe.db.exists("Cinema", doc.cinema):
            cinema = frappe.get_all("Cinema", limit=1)
            if not cinema:
                c = frappe.new_doc("Cinema")
                c.cinema_name = "Cinemasys Default"
                c.insert(ignore_permissions=True)
                doc.cinema = c.name
            else:
                doc.cinema = cinema[0].name

        doc.save(ignore_permissions=True)

        return {"status": "success", "message": "Cập nhật phòng chiếu thành công!"}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - update_cinema_room"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def delete_cinema_room(room_name):
    """
    Xóa một phòng chiếu
    """
    try:
        # Check if any showtime is using this room
        showtimes = frappe.get_all("Showtime", filters={"room": room_name}, limit=1)
        if showtimes:
            frappe.throw(
                "Không thể xóa phòng này vì đã có Lịch chiếu. Vui lòng xóa Lịch chiếu trước."
            )

        # Delete Cinema Seats explicitly to avoid orphaned records
        frappe.db.sql("DELETE FROM `tabCinema Seat` WHERE room = %s", (room_name,))

        # Delete Room
        frappe.delete_doc("Cinema Room", room_name, ignore_permissions=True)
        return {"status": "success", "message": "Xóa phòng chiếu thành công!"}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - delete_cinema_room"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def get_room_details(room_name):
    """
    Lấy thông tin chi tiết và sơ đồ ghế của phòng chiếu
    """
    try:
        room = frappe.get_doc("Cinema Room", room_name)
        seats = frappe.get_all(
            "Cinema Seat",
            filters={"room": room_name},
            fields=["name", "row_char", "seat_number", "seat_type"],
            order_by="row_char ASC, seat_number ASC",
        )
        return {"status": "success", "room": room.as_dict(), "seats": seats}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - get_room_details"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def update_seat_type(seat_id, new_type):
    """
    Cập nhật loại ghế (VIP/Normal) trong phòng chiếu
    """
    try:
        seat = frappe.get_doc("Cinema Seat", seat_id)
        if seat.seat_type != new_type:
            seat.seat_type = new_type
            seat.save(ignore_permissions=True)
        return {"status": "success", "message": "Đã cập nhật loại ghế thành công"}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - update_seat_type"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def delete_cinema_seat(seat_id):
    """
    Xóa một ghế khỏi sơ đồ phòng
    """
    try:
        # Prevent deletion if the seat is already booked in a showtime
        # Check if this seat has any Showtime Seat that is not Empty
        booked_seats = frappe.get_all(
            "Showtime Seat",
            filters={"seat": seat_id, "status": ["!=", "Empty"]},
            limit=1,
        )
        if booked_seats:
            frappe.throw(
                "Không thể xóa ghế này vì đã có khách hàng đặt hoặc đang giữ chỗ trong một Lịch chiếu."
            )

        frappe.db.sql("DELETE FROM `tabShowtime Seat` WHERE seat = %s", (seat_id,))
        frappe.delete_doc("Cinema Seat", seat_id, ignore_permissions=True)
        return {"status": "success", "message": "Xóa ghế thành công!"}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - delete_cinema_seat"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def batch_create_showtimes_by_time(payload):
    """
    Tạo suất chiếu hàng loạt theo khung giờ
    """
    import json

    try:
        data = json.loads(payload) if isinstance(payload, str) else payload
        date = data.get("date")
        start_time_str = data.get("start_time")  # HH:mm
        end_time_str = data.get("end_time")  # HH:mm
        base_price = data.get("base_price", 60000)
        room_movie_map = data.get("room_movie_map", [])

        if not date or not start_time_str or not end_time_str or not room_movie_map:
            frappe.throw("Vui lòng cung cấp đủ thông tin (date, time, room mappings).")

        start_dt_str = f"{date} {start_time_str}:00"

        count = 0
        for item in room_movie_map:
            room = item.get("room")
            movie = item.get("movie")
            if not room or not movie or movie == "EMPTY":
                continue  # Skip empty assignments
                
            movie_doc = frappe.get_doc("Movie", movie)
            duration_mins = movie_doc.duration or 120
            from datetime import datetime, timedelta
            start_dt = datetime.strptime(start_dt_str, "%Y-%m-%d %H:%M:%S")
            end_dt = start_dt + timedelta(minutes=duration_mins)
            end_dt_str = end_dt.strftime("%Y-%m-%d %H:%M:%S")

            # Check overlap
            conflicts = frappe.db.sql(
                """
                SELECT name FROM `tabShowtime` 
                WHERE room = %s 
                AND start_time < %s 
                AND end_time > %s
            """,
                (room, end_dt_str, start_dt_str),
            )

            if conflicts:
                frappe.throw(
                    f"Phòng {room} đã có lịch chiếu trùng lấp vào lúc {start_dt_str} - {end_dt_str}."
                )

            doc = frappe.new_doc("Showtime")
            doc.movie = movie
            doc.room = room
            doc.start_time = start_dt_str
            doc.end_time = end_dt_str
            doc.base_price = base_price
            doc.insert(ignore_permissions=True)

            # Generate seats
            room_seats = frappe.get_all("Cinema Seat", filters={"room": room})
            for r_seat in room_seats:
                s_doc = frappe.get_doc(
                    {
                        "doctype": "Showtime Seat",
                        "showtime": doc.name,
                        "seat": r_seat.name,
                        "status": "Empty",
                    }
                )
                s_doc.insert(ignore_permissions=True)
            count += 1

        frappe.db.commit()
        return {
            "status": "success",
            "message": f"Tạo thành công {count} suất chiếu và phân bổ ghế.",
        }
    except frappe.ValidationError:
        raise
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - batch_create_by_time"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def get_vouchers():
    """
    Lấy danh sách các mã giảm giá (Voucher)
    """
    return {
        "status": "success",
        "data": frappe.get_all(
            "Cinema Voucher",
            fields=[
                "name",
                "code",
                "discount_type",
                "discount_amount",
                "min_spend",
                "expiry_date",
                "max_usage",
                "usage_count",
                "is_active",
            ],
            order_by="creation desc",
        ),
    }


@frappe.whitelist()
def create_voucher(**kwargs):
    """
    Tạo mã giảm giá mới
    """
    try:
        data = kwargs
        if "cmd" in data:
            del data["cmd"]

        doc = frappe.get_doc(
            {
                "doctype": "Cinema Voucher",
                "code": data.get("code", "").upper(),
                "discount_type": data.get("discount_type"),
                "discount_amount": float(data.get("discount_amount", 0)),
                "min_spend": float(data.get("min_spend") or 0),
                "expiry_date": (
                    data.get("expiry_date") if data.get("expiry_date") else None
                ),
                "max_usage": int(data.get("max_usage") or 0),
                "is_active": data.get("is_active", 1),
            }
        )
        doc.insert(ignore_permissions=True)
        return {"status": "success"}
    except Exception as e:
        frappe.throw(str(e))


@frappe.whitelist()
def update_voucher(**kwargs):
    """
    Cập nhật thông tin mã giảm giá
    """
    try:
        data = kwargs
        if "cmd" in data:
            del data["cmd"]

        name = data.get("name")
        if not name:
            frappe.throw("Voucher name is required")

        doc = frappe.get_doc("Cinema Voucher", name)
        doc.code = data.get("code", "").upper()
        doc.discount_type = data.get("discount_type")
        doc.discount_amount = float(data.get("discount_amount", 0))
        doc.min_spend = float(data.get("min_spend") or 0)
        doc.expiry_date = data.get("expiry_date") if data.get("expiry_date") else None
        doc.max_usage = int(data.get("max_usage") or 0)
        doc.save(ignore_permissions=True)
        return {"status": "success"}
    except Exception as e:
        frappe.throw(str(e))


@frappe.whitelist()
def delete_voucher(name):
    """
    Xóa mã giảm giá
    """
    try:
        frappe.delete_doc("Cinema Voucher", name, ignore_permissions=True)
        return {"status": "success"}
    except Exception as e:
        frappe.throw(str(e))


@frappe.whitelist()
def toggle_voucher(name, status):
    """
    Bật/Tắt trạng thái hoạt động của mã giảm giá
    """
    frappe.db.set_value("Cinema Voucher", name, "is_active", int(status))
    return {"status": "success"}


@frappe.whitelist()
def get_users():
    """
    Lấy danh sách người dùng trong hệ thống
    """
    if not frappe.db.exists("Custom Field", "User-block_comments"):
        frappe.get_doc(
            {
                "doctype": "Custom Field",
                "dt": "User",
                "fieldname": "block_comments",
                "label": "Block Comments",
                "fieldtype": "Check",
                "default": "0",
                "insert_after": "enabled",
            }
        ).insert(ignore_permissions=True)
        frappe.db.commit()

    return {
        "status": "success",
        "data": frappe.get_all(
            "User",
            fields=[
                "name",
                "email",
                "full_name",
                "cinema_role",
                "loyalty_points",
                "loyalty_tier",
                "enabled",
                "block_comments",
            ],
            filters={"name": ["!=", "Administrator"]},
            order_by="creation desc",
        ),
    }


@frappe.whitelist()
def toggle_user_login(email, enabled):
    """
    Khóa/Mở khóa quyền đăng nhập của người dùng
    """
    if email == "Administrator":
        frappe.throw("Không thể khóa Administrator")
    frappe.db.set_value("User", email, "enabled", int(enabled))
    return {"status": "success"}


@frappe.whitelist()
def toggle_user_comment(email, block_comments):
    """
    Khóa/Mở khóa quyền bình luận của người dùng
    """
    if email == "Administrator":
        frappe.throw("Không thể chặn Administrator")
    frappe.db.set_value("User", email, "block_comments", int(block_comments))
    return {"status": "success"}


@frappe.whitelist()
def update_user_role(email, role):
    """
    Cập nhật vai trò (Role) của người dùng
    """
    try:
        frappe.db.set_value("User", email, "cinema_role", role)

        user_doc = frappe.get_doc("User", email)
        app_roles = ["Cinema Admin", "Staff POS", "Inventory Staff", "System Manager"]

        for r in app_roles:
            user_doc.remove_roles(r)

        role_map = {
            "Cinema Admin": ["Cinema Admin", "System Manager"],
            "Cinema POS": ["Staff POS"],
            "Cinema Warehouse": ["Inventory Staff"],
        }

        new_roles = role_map.get(role, [])
        for r in new_roles:
            user_doc.add_roles(r)

        return {"status": "success"}
    except Exception as e:
        frappe.throw(str(e))


@frappe.whitelist()
def get_financial_report(period="today"):
    """
    Lấy báo cáo tài chính tổng hợp
    """
    import datetime

    today = datetime.date.today()
    start_date = today

    if period == "week":
        start_date = today - datetime.timedelta(days=today.weekday())
    elif period == "month":
        start_date = today.replace(day=1)

    orders = frappe.get_all(
        "Order",
        filters={
            "creation": [">=", start_date],
            "docstatus": 1,
            "payment_status": "Paid",
        },
        fields=[
            "name",
            "total_price",
            "staff_in_charge",
            "creation",
            "customer",
            "amended_from",
        ],
    )

    cash_total = 0
    vnpay_total = 0

    for o in orders:
        if o.staff_in_charge:
            o.payment_method = "Cash"
            cash_total += o.total_price
        else:
            o.payment_method = "VNPAY"
            vnpay_total += o.total_price

        # Get customer name for UI
        o.customer_name = (
            frappe.db.get_value("User", o.customer, "full_name")
            if o.customer
            else "Khách vãng lai"
        )

    # Tính Thất thoát kho & Chi phí nhập hàng
    loss_total = 0
    receipt_total = 0
    expense_transactions = []

    # 1. Từ Phiếu Nhập Kho (Inventory Receipt)
    receipts = frappe.get_all(
        "Inventory Receipt",
        filters={"receipt_date": [">=", start_date], "docstatus": 1},
        fields=["name", "supplier", "creation"],
    )
    for r in receipts:
        doc = frappe.get_doc("Inventory Receipt", r.name)
        amount = 0
        for item in doc.items:
            amount += item.quantity * (item.unit_price or 0)
        receipt_total += amount
        if amount > 0:
            expense_transactions.append(
                {
                    "name": r.name,
                    "type": "Nhập Kho",
                    "creation": r.creation,
                    "reason": f"NCC: {r.supplier or 'Không rõ'}",
                    "amount": amount,
                }
            )

    # 2. Từ Xuất kho Hư hỏng (Wastage)
    issues = frappe.get_all(
        "Inventory Issue",
        filters={"issue_date": [">=", start_date], "reason": "Wastage", "docstatus": 1},
        fields=["name", "creation"],
    )
    for issue in issues:
        doc = frappe.get_doc("Inventory Issue", issue.name)
        amount = 0
        for item in doc.items:
            price = frappe.db.get_value("Product", item.product, "price") or 0
            amount += item.quantity * price
        loss_total += amount
        if amount > 0:
            expense_transactions.append(
                {
                    "name": issue.name,
                    "type": "Hư Hỏng",
                    "creation": issue.creation,
                    "reason": "Xuất kho hủy/hư hỏng",
                    "amount": amount,
                }
            )

    # 3. Từ Kiểm kê kho âm (Approved Audits)
    audits = frappe.get_all(
        "Inventory Audit",
        filters={
            "audit_date": [">=", start_date],
            "status": "Approved",
            "docstatus": 1,
        },
        fields=["name", "creation"],
    )
    for audit in audits:
        doc = frappe.get_doc("Inventory Audit", audit.name)
        amount = 0
        reasons = []
        for item in doc.items:
            discrepancy = item.actual_quantity - item.system_quantity
            if discrepancy < 0:
                price = frappe.db.get_value("Product", item.product, "price") or 0
                amount += abs(discrepancy) * price
                if item.discrepancy_reason:
                    reasons.append(item.discrepancy_reason)

        loss_total += amount
        if amount > 0:
            expense_transactions.append(
                {
                    "name": audit.name,
                    "type": "Mất Mát",
                    "creation": audit.creation,
                    "reason": ", ".join(reasons) if reasons else "Kiểm kê hụt kho",
                    "amount": amount,
                }
            )

    # Sắp xếp danh sách chi phí theo thời gian (mới nhất lên đầu)
    expense_transactions.sort(key=lambda x: x["creation"], reverse=True)

    return {
        "status": "success",
        "data": {
            "cash_total": cash_total,
            "vnpay_total": vnpay_total,
            "total_revenue": cash_total + vnpay_total,
            "loss_total": loss_total,
            "receipt_total": receipt_total,
            "transactions": orders,
            "expense_transactions": expense_transactions,
        },
    }


@frappe.whitelist()
def get_pending_audits():
    """
    Lấy danh sách các phiếu kiểm kê đang chờ duyệt
    """
    audits = frappe.get_all(
        "Inventory Audit",
        filters={"status": "Pending Approval"},
        fields=["name", "audit_date", "creation", "owner"],
        order_by="creation desc",
    )

    for a in audits:
        doc = frappe.get_doc("Inventory Audit", a.name)
        items = []
        for i in doc.items:
            items.append(
                {
                    "product": i.product,
                    "product_name": frappe.db.get_value(
                        "Product", i.product, "product_name"
                    )
                    or i.product,
                    "system_quantity": i.system_quantity,
                    "actual_quantity": i.actual_quantity,
                    "discrepancy": i.actual_quantity - i.system_quantity,
                    "reason": i.discrepancy_reason,
                }
            )
        a["items"] = items

    return {"status": "success", "data": audits}


@frappe.whitelist()
def review_audit(audit_id, action):
    """
    Duyệt hoặc từ chối phiếu kiểm kê kho
    """
    from cinema_management.api.inventory_api import make_stock_ledger_entry

    try:
        doc = frappe.get_doc("Inventory Audit", audit_id)
        if doc.status != "Pending Approval":
            frappe.throw(
                "Chỉ có thể duyệt phiếu đang ở trạng thái Chờ Duyệt (Pending Approval)"
            )

        if action == "approve":
            doc.status = "Approved"
            doc.save(ignore_permissions=True)
            doc.submit()

            # Auto update stock
            for item in doc.items:
                discrepancy = item.actual_quantity - item.system_quantity
                if discrepancy != 0:
                    make_stock_ledger_entry(
                        product_id=item.product,
                        qty_change=discrepancy,
                        voucher_type="Inventory Audit",
                        voucher_no=doc.name,
                        remarks=f"Admin duyệt kiểm kê: {item.discrepancy_reason}",
                    )
        elif action == "reject":
            doc.status = "Rejected"
            doc.save(ignore_permissions=True)
        else:
            frappe.throw("Hành động không hợp lệ.")

        return {"status": "success", "message": f"Đã {action} phiếu kiểm kê {audit_id}"}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(), title="Cinema API - review_audit"
        )
        frappe.throw(str(e))


@frappe.whitelist()
def auto_update_movie_status():
    """
    Job tự động cập nhật trạng thái phim dựa trên lịch chiếu
    """
    try:
        from frappe.utils import today  # pyrefly: ignore [missing-import]

        current_date = today()

        # Lấy tất cả phim Đang chiếu hoặc Sắp chiếu
        movies = frappe.get_all("Movie", filters={"status": ["!=", "Ngừng chiếu"]})

        for m in movies:
            doc = frappe.get_doc("Movie", m.name)

            # 1. Kiểm tra xem có suất chiếu nào TỪ HÔM NAY TRỞ ĐI không
            future_showings = frappe.db.sql(
                """
                SELECT name FROM `tabShowtime` 
                WHERE movie = %s AND DATE(start_time) >= %s 
                LIMIT 1
            """,
                (m.name, current_date),
            )

            if not future_showings:
                # Nếu không có suất chiếu nào hôm nay hoặc tương lai:
                # - Nếu phim đang "Đang chiếu" -> Hết lịch chiếu -> Ngừng chiếu
                # - Nếu phim đang "Sắp chiếu" -> Quản trị viên chưa xếp lịch -> Giữ nguyên
                if doc.status == "Đang chiếu":
                    frappe.db.set_value("Movie", m.name, "status", "Ngừng chiếu")
            else:
                # 2. Nếu có lịch chiếu, và phim đang "Sắp chiếu"
                if doc.status == "Sắp chiếu":
                    # Kiểm tra xem có lịch chiếu nào <= hôm nay không (ví dụ: hôm nay)
                    has_showing_now = frappe.db.sql(
                        """
                        SELECT name FROM `tabShowtime` 
                        WHERE movie = %s AND DATE(start_time) <= %s 
                        LIMIT 1
                    """,
                        (m.name, current_date),
                    )

                    if has_showing_now:
                        frappe.db.set_value("Movie", m.name, "status", "Đang chiếu")

        frappe.db.commit()
        return {"status": "success"}
    except Exception as e:
        frappe.log_error(
            message=frappe.get_traceback(),
            title="Cinema API - auto_update_movie_status",
        )

@frappe.whitelist()
def preview_auto_schedule(payload):
    """
    Xem trước danh sách phân bổ lịch chiếu tự động
    """
    import json
    from datetime import datetime, timedelta
    
    try:
        data = json.loads(payload)
        start_date_str = data.get("start_date")
        end_date_str = data.get("end_date")
        movie_demands = data.get("movie_demands", [])  # [{"movie": "name", "demand": 5}]
        base_price = data.get("base_price", 60000)
        
        start_date = datetime.strptime(start_date_str, "%Y-%m-%d").date()
        end_date = datetime.strptime(end_date_str, "%Y-%m-%d").date()
        
        # Sort demands by highest demand first
        movie_demands = sorted(movie_demands, key=lambda x: int(x.get("demand", 0)), reverse=True)
        
        # Get rooms
        rooms = frappe.get_all("Cinema Room", fields=["name", "room_name", "screen_type"])
        if not rooms:
            frappe.throw("Chưa có phòng chiếu nào trong hệ thống")
            
        # Get movies info
        movie_docs = {}
        for m in movie_demands:
            m_name = m.get("movie")
            doc = frappe.get_doc("Movie", m_name)
            movie_docs[m_name] = doc
            
        # Peak hours config
        peak_start_hour = 18
        peak_end_hour = 22
        cleaning_time_mins = 30
        
        proposed_showtimes = []
        
        # Loop through each day
        current_date = start_date
        while current_date <= end_date:
            # For each day, initialize room availability slots
            room_slots = {
                r.name: [{"start": 9 * 60, "end": 23.5 * 60}] for r in rooms
            }
            
            daily_movie_slots = {}
            
            # Fetch existing showtimes for current_date to avoid overlapping
            start_of_day = datetime.combine(current_date, datetime.min.time())
            end_of_day = datetime.combine(current_date, datetime.max.time())
            
            existing_sts = frappe.get_all(
                "Showtime",
                filters={"start_time": ["between", [start_of_day, end_of_day]]},
                fields=["movie", "room", "start_time", "end_time"]
            )
            
            for st in existing_sts:
                # Handle start_time and end_time types
                st_start_dt = datetime.strptime(st.start_time, "%Y-%m-%d %H:%M:%S") if isinstance(st.start_time, str) else st.start_time
                st_end_dt = datetime.strptime(st.end_time, "%Y-%m-%d %H:%M:%S") if isinstance(st.end_time, str) else st.end_time
                
                st_start_mins = (st_start_dt - start_of_day).total_seconds() / 60
                st_end_mins = (st_end_dt - start_of_day).total_seconds() / 60
                
                # Mark movie as playing to prevent overlaps for the same movie
                daily_movie_slots.setdefault(st.movie, []).append({
                    "start": st_start_mins,
                    "end": st_end_mins
                })
                
                # Cut out room availability
                if st.room in room_slots:
                    blocked_start = st_start_mins
                    blocked_end = st_end_mins + cleaning_time_mins
                    
                    new_r_slots = []
                    for slot in room_slots[st.room]:
                        # If no overlap, keep slot
                        if slot["end"] <= blocked_start or slot["start"] >= blocked_end:
                            new_r_slots.append(slot)
                        else:
                            # Split slot around the blocked interval
                            if slot["start"] < blocked_start:
                                new_r_slots.append({"start": slot["start"], "end": blocked_start})
                            if slot["end"] > blocked_end:
                                new_r_slots.append({"start": blocked_end, "end": slot["end"]})
                    room_slots[st.room] = new_r_slots
            
            # Helper to check overlap for the same movie (offset by gap_mins)
            def is_overlapping_movie(movie_name, start_mins, end_mins, gap_mins):
                for s in daily_movie_slots.get(movie_name, []):
                    if abs(start_mins - s["start"]) < gap_mins:
                        return True
                return False

            # Helper to find slot
            def find_and_consume_slot(m_name, duration_mins, is_peak_only, gap_mins):
                required_mins = duration_mins + cleaning_time_mins
                
                if is_peak_only:
                    for r_name in room_slots:
                        for idx, slot in enumerate(room_slots[r_name]):
                            peak_s = max(slot["start"], peak_start_hour * 60)
                            peak_e = min(slot["end"], peak_end_hour * 60)
                            
                            possible_start = peak_s
                            while possible_start + required_mins <= peak_e:
                                if not is_overlapping_movie(m_name, possible_start, possible_start + duration_mins, gap_mins):
                                    actual_start = possible_start
                                    actual_end = possible_start + required_mins
                                    
                                    new_slots = []
                                    if actual_start > slot["start"]:
                                        new_slots.append({"start": slot["start"], "end": actual_start})
                                    if actual_end < slot["end"]:
                                        new_slots.append({"start": actual_end, "end": slot["end"]})
                                        
                                    room_slots[r_name].pop(idx)
                                    room_slots[r_name].extend(new_slots)
                                    
                                    daily_movie_slots.setdefault(m_name, []).append({"start": actual_start, "end": actual_start + duration_mins})
                                    return r_name, actual_start
                                possible_start += 15
                    return None, None
                
                # Any slot
                for r_name in room_slots:
                    for idx, slot in enumerate(room_slots[r_name]):
                        possible_start = slot["start"]
                        while possible_start + required_mins <= slot["end"]:
                            if not is_overlapping_movie(m_name, possible_start, possible_start + duration_mins, gap_mins):
                                actual_start = possible_start
                                actual_end = possible_start + required_mins
                                
                                new_slots = []
                                if actual_start > slot["start"]:
                                    new_slots.append({"start": slot["start"], "end": actual_start})
                                if actual_end < slot["end"]:
                                    new_slots.append({"start": actual_end, "end": slot["end"]})
                                    
                                room_slots[r_name].pop(idx)
                                room_slots[r_name].extend(new_slots)
                                
                                daily_movie_slots.setdefault(m_name, []).append({"start": actual_start, "end": actual_start + duration_mins})
                                return r_name, actual_start
                            possible_start += 15
                            
                return None, None
                
            
            # Process demands for this day
            for m in movie_demands:
                demand = int(m.get("demand", 0))
                if demand <= 0: continue
                
                m_name = m.get("movie")
                duration = movie_docs[m_name].duration or 120
                
                # If demand >= 3, at least 1 peak. If >=5, at least 2 peak.
                peak_target = 1 if demand >= 2 else 0
                if demand >= 5: peak_target = 2
                
                for i in range(demand):
                    is_peak = i < peak_target
                    
                    r_name, start_mins = None, None
                    
                    # Try with degrading gaps to space out showtimes logically
                    gaps_to_try = [150, 120, 90, 60, 30, 15]
                    
                    if is_peak:
                        for gap in gaps_to_try:
                            r_name, start_mins = find_and_consume_slot(m_name, duration, True, gap)
                            if r_name: break
                            
                    if not r_name:
                        for gap in gaps_to_try:
                            r_name, start_mins = find_and_consume_slot(m_name, duration, False, gap)
                            if r_name: break
                    
                    if r_name and start_mins:
                        # Convert to datetime string
                        start_dt = datetime.combine(current_date, datetime.min.time()) + timedelta(minutes=start_mins)
                        end_dt = start_dt + timedelta(minutes=duration)
                        
                        room_title = next((r.room_name for r in rooms if r.name == r_name), r_name)
                        
                        proposed_showtimes.append({
                            "name": f"tmp_{len(proposed_showtimes)}_{m_name}",
                            "movie": m_name,
                            "movie_title": movie_docs[m_name].title,
                            "poster_url": movie_docs[m_name].poster_url,
                            "room": r_name,
                            "room_name": room_title,
                            "start_time": start_dt.strftime("%Y-%m-%d %H:%M:%S"),
                            "end_time": end_dt.strftime("%Y-%m-%d %H:%M:%S"),
                            "base_price": base_price
                        })
            
            current_date += timedelta(days=1)
            
        total_requested = sum(int(m.get("demand", 0)) for m in movie_demands) * ((end_date - start_date).days + 1)
        total_scheduled = len(proposed_showtimes)
        
        warning_msg = ""
        if total_scheduled < total_requested:
            warning_msg = f"CẢNH BÁO: Rạp bị quá tải! Hệ thống chỉ có thể xếp được {total_scheduled}/{total_requested} suất chiếu yêu cầu do đã hết phòng hoặc kín giờ."
            
        return {"status": "success", "data": {"showtimes": proposed_showtimes, "warning": warning_msg}}
        
    except Exception as e:
        frappe.log_error(message=frappe.get_traceback(), title="Cinema API - preview_auto_schedule")
        frappe.throw(str(e))

@frappe.whitelist()
def save_auto_schedule(payload):
    """
    Lưu danh sách lịch chiếu tự động vào cơ sở dữ liệu
    """
    import json
    
    try:
        if "Cinema Admin" not in frappe.get_roles():
            frappe.throw("Không có quyền tạo suất chiếu", frappe.PermissionError)
            
        showtimes = json.loads(payload)
        if not showtimes:
            frappe.throw("Không có suất chiếu nào để lưu")
            
        count = 0
        for st in showtimes:
            doc = frappe.new_doc("Showtime")
            doc.movie = st.get("movie")
            doc.room = st.get("room")
            doc.start_time = st.get("start_time")
            doc.end_time = st.get("end_time")
            doc.base_price = st.get("base_price")
            doc.insert(ignore_permissions=True)
            
            # Generate seats
            room_seats = frappe.get_all("Cinema Seat", filters={"room": doc.room})
            for r_seat in room_seats:
                s_doc = frappe.get_doc(
                    {
                        "doctype": "Showtime Seat",
                        "showtime": doc.name,
                        "seat": r_seat.name,
                        "status": "Empty",
                    }
                )
                s_doc.insert(ignore_permissions=True)
                
            count += 1
            
        return {"status": "success", "message": f"Đã tự động lưu thành công {count} suất chiếu!"}
    except Exception as e:
        frappe.log_error(message=frappe.get_traceback(), title="Cinema API - save_auto_schedule")
        frappe.throw(str(e))
