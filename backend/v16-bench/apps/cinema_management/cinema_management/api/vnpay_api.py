# pyrefly: ignore [missing-import]
import frappe

# pyrefly: ignore [missing-import]
from frappe import _  # pyrefly: ignore [missing-import]
from cinema_management.api.email_utils import send_ticket_email
import os
import hashlib
import hmac
import urllib.parse
from datetime import datetime


def hmacsha512(key, data):
    """
    Thuật toán băm HMAC-SHA512 tạo chữ ký bảo mật cho VNPAY
    """
    byteKey = key.encode("utf-8")
    byteData = data.encode("utf-8")
    return hmac.new(byteKey, byteData, hashlib.sha512).hexdigest()


@frappe.whitelist()
def create_payment_url(order_id):
    """
    Tạo URL thanh toán chuyển hướng sang cổng VNPAY
    """
    try:
        order = frappe.get_doc("Order", order_id)
        if not order:
            frappe.throw("Không tìm thấy đơn hàng!")

        vnp_TmnCode = os.getenv("VNPAY_TMNCODE", "")
        vnp_HashSecret = os.getenv("VNPAY_HASHSECRET", "")
        vnp_Url = os.getenv("VNPAY_URL", "")
        vnp_ReturnUrl = os.getenv("VNPAY_RETURN_URL", "")

        if not vnp_TmnCode or not vnp_HashSecret:
            frappe.throw("Chưa cấu hình VNPAY trong file .env!")

        vnp_TxnRef = order_id
        vnp_OrderInfo = f"Thanh toan ve xem phim ma {order_id}"
        vnp_OrderType = "billpayment"

        # fallback to final_amount if total_price is 0
        amount_to_pay = order.total_price or order.final_amount or 0
        if amount_to_pay == 0:
            frappe.throw("Tổng tiền đơn hàng bằng 0, không thể thanh toán.")

        vnp_Amount = int(amount_to_pay) * 100
        vnp_Locale = "vn"
        vnp_IpAddr = "127.0.0.1"
        vnp_CreateDate = datetime.now().strftime("%Y%m%d%H%M%S")

        inputData = {
            "vnp_Version": "2.1.0",
            "vnp_Command": "pay",
            "vnp_TmnCode": vnp_TmnCode,
            "vnp_Amount": str(vnp_Amount),
            "vnp_CreateDate": vnp_CreateDate,
            "vnp_CurrCode": "VND",
            "vnp_IpAddr": vnp_IpAddr,
            "vnp_Locale": vnp_Locale,
            "vnp_OrderInfo": vnp_OrderInfo,
            "vnp_OrderType": vnp_OrderType,
            "vnp_ReturnUrl": vnp_ReturnUrl,
            "vnp_TxnRef": vnp_TxnRef,
        }

        # Sắp xếp key theo thứ tự alphabet
        inputData = dict(sorted(inputData.items()))

        # Build query string
        query_string = ""
        seq = 0
        for key, val in inputData.items():
            if seq == 1:
                query_string = (
                    query_string + "&" + key + "=" + urllib.parse.quote_plus(str(val))
                )
            else:
                seq = 1
                query_string = key + "=" + urllib.parse.quote_plus(str(val))

        # Tạo chữ ký HMAC-SHA512
        vnp_SecureHash = hmacsha512(vnp_HashSecret, query_string)

        # URL cuối cùng
        payment_url = vnp_Url + "?" + query_string + "&vnp_SecureHash=" + vnp_SecureHash

        return {"status": "success", "data": {"payment_url": payment_url}}

    except Exception as e:
        frappe.log_error(message=frappe.get_traceback(), title="VNPAY Error")
        frappe.throw(
            _("Lỗi tạo URL thanh toán: {0}").format(str(e)), frappe.ValidationError
        )


@frappe.whitelist(allow_guest=True)
def vnpay_return():
    """
    Webhook xử lý kết quả trả về từ VNPAY (IPN) và sinh vé
    """
    try:
        # Frontend sẽ truyền các params nhận được từ VNPAY về hàm này
        request_params = frappe.local.form_dict.copy()

        # Xóa các param không phải của VNPAY (nếu có do frappe thêm vào)
        if "cmd" in request_params:
            del request_params["cmd"]

        vnp_SecureHash = request_params.pop("vnp_SecureHash", "")

        if "vnp_SecureHashType" in request_params:
            request_params.pop("vnp_SecureHashType")

        vnp_HashSecret = os.getenv("VNPAY_HASHSECRET", "")

        # Sort lại params
        request_params = dict(sorted(request_params.items()))

        query_string = ""
        seq = 0
        for key, val in request_params.items():
            if seq == 1:
                query_string = (
                    query_string + "&" + key + "=" + urllib.parse.quote_plus(str(val))
                )
            else:
                seq = 1
                query_string = key + "=" + urllib.parse.quote_plus(str(val))

        # Hash lại để so sánh
        my_hash = hmacsha512(vnp_HashSecret, query_string)

        if my_hash != vnp_SecureHash:
            return {
                "status": "error",
                "message": "Chữ ký số không hợp lệ (Invalid Signature)",
                "data": False,
            }

        # Kiểm tra mã phản hồi
        vnp_ResponseCode = request_params.get("vnp_ResponseCode")
        order_id = request_params.get("vnp_TxnRef")
        transaction_no = request_params.get("vnp_TransactionNo")

        order = frappe.get_doc("Order", order_id)

        if vnp_ResponseCode == "00":
            # Thanh toán thành công
            if order.payment_status != "Paid":
                order.payment_status = "Paid"
                order.payment_reference = transaction_no
                order.save(ignore_permissions=True)
                if order.docstatus == 0:
                    order.submit()

                # Cập nhật trạng thái ghế
                for t in order.tickets:
                    st_seat = frappe.get_doc("Showtime Seat", t.showtime_seat)
                    st_seat.status = "Reserved"
                    st_seat.save(ignore_permissions=True)

                # Loyalty and Voucher updates
                if order.applied_voucher:
                    try:
                        v_name = frappe.db.get_value(
                            "Cinema Voucher", {"code": order.applied_voucher}, "name"
                        )
                        if v_name:
                            v_doc = frappe.get_doc("Cinema Voucher", v_name)
                            v_doc.usage_count += 1
                            v_doc.save(ignore_permissions=True)
                    except Exception as ve:
                        frappe.log_error(
                            f"Error updating voucher {order.applied_voucher}: {str(ve)}"
                        )

                try:
                    user_doc = frappe.get_doc("User", order.customer)
                    if order.points_used:
                        user_doc.loyalty_points = max(
                            0, user_doc.loyalty_points - order.points_used
                        )

                    earned_points = int(order.total_price / 10000)
                    user_doc.loyalty_points += earned_points
                    user_doc.save(ignore_permissions=True)
                except Exception as ue:
                    frappe.log_error(
                        f"Error updating loyalty for {order.customer}: {str(ue)}"
                    )

                frappe.db.commit()

                try:
                    send_ticket_email(order.name)
                except Exception as e:
                    frappe.log_error(f"Lỗi gửi email vé VNPAY: {str(e)}", "Email Error")

            return {
                "status": "success",
                "message": "Thanh toán thành công",
                "data": True,
            }
        else:
            # Thanh toán thất bại hoặc bị hủy
            if order.payment_status == "Pending":
                order.payment_status = "Cancelled"
                order.save(ignore_permissions=True)
                
                # Giải phóng ghế
                for t in order.tickets:
                    st_seat = frappe.get_doc("Showtime Seat", t.showtime_seat)
                    st_seat.status = "Empty"
                    st_seat.locked_by_user = None
                    st_seat.save(ignore_permissions=True)
                    
                    frappe.publish_realtime(
                        event="seat_status_changed",
                        message={
                            "showtime": st_seat.showtime,
                            "seat_id": t.showtime_seat,
                            "status": "Empty"
                        },
                        room=f"task_progress:showtime_{st_seat.showtime}"
                    )
                frappe.db.commit()

            return {
                "status": "error",
                "message": f"Thanh toán thất bại. Mã lỗi: {vnp_ResponseCode}",
                "data": False,
            }

    except Exception as e:
        frappe.log_error(message=frappe.get_traceback(), title="VNPAY Return Error")
        return {"status": "error", "message": str(e)}
