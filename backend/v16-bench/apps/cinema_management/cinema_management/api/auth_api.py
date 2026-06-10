# pyrefly: ignore [missing-import]
import frappe
import random

# pyrefly: ignore [missing-import]
from frappe.auth import LoginManager  # pyrefly: ignore [missing-import]
from cinema_management.api.email_utils import send_email_helper


@frappe.whitelist()
def get_me():
    """
    Lấy thông tin của người dùng đang đăng nhập
    """
    user = frappe.session.user
    if user == "Guest":
        frappe.throw("Chưa đăng nhập", frappe.PermissionError)

    user_doc = frappe.get_doc("User", user)
    roles = [r.role for r in user_doc.roles]

    return {
        "status": "success",
        "data": {
            "email": user_doc.email,
            "full_name": user_doc.full_name,
            "roles": roles,
        },
    }


@frappe.whitelist(allow_guest=True)
def request_otp(email):
    """
    Yêu cầu gửi mã OTP về email
    """
    if not email:
        frappe.throw("Vui lòng cung cấp email hợp lệ!")

    otp = str(random.randint(100000, 999999))
    frappe.cache().set_value(f"otp_{email}", otp, expires_in_sec=300)

    html = f"""
    <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 500px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px;">
        <h2 style="color: #111827;">CINEMASYS</h2>
        <p>Mã xác thực CINEMASYS của bạn là:</p>
        <div style="background: #f3f4f6; padding: 15px; text-align: center; border-radius: 6px; margin: 20px 0;">
            <b style="font-size: 32px; letter-spacing: 5px; color: #eab308;">{otp}</b>
        </div>
        <p style="color: #6b7280; font-size: 14px;">Mã này có hiệu lực trong 5 phút. Vui lòng không chia sẻ cho bất kỳ ai.</p>
    </div>
    """

    success = send_email_helper(email, "Mã xác thực CINEMASYS", html)
    if success:
        return {"status": "success", "message": "OTP sent"}
    else:
        frappe.throw("Không thể gửi email OTP, vui lòng thử lại sau.")


@frappe.whitelist(allow_guest=True)
def verify_otp(email, otp_code):
    """
    Xác thực mã OTP và tạo phiên đăng nhập (Session)
    """
    if not email or not otp_code:
        frappe.throw("Vui lòng cung cấp email và mã OTP")

    cached_otp = frappe.cache().get_value(f"otp_{email}")
    if not cached_otp:
        frappe.throw("Mã OTP đã hết hạn hoặc không tồn tại")

    if str(cached_otp) != str(otp_code):
        frappe.throw("Mã OTP không chính xác")

    # Clear OTP
    frappe.cache().delete_value(f"otp_{email}")

    # Check if user exists
    if not frappe.db.exists("User", email):
        frappe.throw("Tài khoản không tồn tại, vui lòng đăng ký")

    # Login via LoginManager
    frappe.local.login_manager = LoginManager()
    frappe.local.login_manager.user = email
    frappe.local.login_manager.post_login()

    frappe.db.commit()
    return {"status": "success", "message": "Logged in successfully"}


@frappe.whitelist(allow_guest=True)
def register_with_otp(email, password, full_name, otp_code):
    """
    Đăng ký tài khoản mới và gửi mã OTP
    """
    if not email or not password or not full_name or not otp_code:
        frappe.throw("Vui lòng điền đầy đủ thông tin và mã OTP")

    cached_otp = frappe.cache().get_value(f"otp_{email}")
    if not cached_otp:
        frappe.throw("Mã OTP đã hết hạn hoặc không tồn tại")

    if str(cached_otp) != str(otp_code):
        frappe.throw("Mã OTP không chính xác")

    # Check if user exists
    if frappe.db.exists("User", email):
        frappe.throw("Tài khoản email này đã được đăng ký, vui lòng đăng nhập")

    # Create user
    user = frappe.get_doc(
        {
            "doctype": "User",
            "email": email,
            "first_name": full_name,
            "new_password": password,
            "send_welcome_email": 0,
            "loyalty_points": 0,
            "loyalty_tier": "Đồng",
        }
    )
    user.insert(ignore_permissions=True)
    user.add_roles("Customer")

    # Clear OTP
    frappe.cache().delete_value(f"otp_{email}")

    # Login via LoginManager
    frappe.local.login_manager = LoginManager()
    frappe.local.login_manager.user = email
    frappe.local.login_manager.post_login()

    frappe.db.commit()
    return {"status": "success", "message": "Registered and logged in successfully"}


@frappe.whitelist(allow_guest=True)
def check_otp_validity(email, otp_code):
    """
    Kiểm tra xem mã OTP còn hiệu lực hay không
    """
    if not email or not otp_code:
        frappe.throw("Vui lòng cung cấp email và mã OTP")
    cached_otp = frappe.cache().get_value(f"otp_{email}")
    if not cached_otp:
        frappe.throw("Mã OTP đã hết hạn hoặc không tồn tại")
    if str(cached_otp) != str(otp_code):
        frappe.throw("Mã OTP không chính xác")
    return {"status": "success"}


@frappe.whitelist(allow_guest=True)
def reset_password_with_otp(email, otp_code, new_password):
    """
    Đặt lại mật khẩu sử dụng mã xác thực OTP
    """
    if not email or not otp_code or not new_password:
        frappe.throw("Vui lòng cung cấp đầy đủ thông tin (email, mã OTP, mật khẩu mới)")

    cached_otp = frappe.cache().get_value(f"otp_{email}")
    if not cached_otp:
        frappe.throw("Mã OTP đã hết hạn hoặc không tồn tại")

    if str(cached_otp) != str(otp_code):
        frappe.throw("Mã OTP không chính xác")

    if not frappe.db.exists("User", email):
        frappe.throw("Tài khoản không tồn tại")

    user = frappe.get_doc("User", email)
    user.new_password = new_password
    user.save(ignore_permissions=True)

    frappe.cache().delete_value(f"otp_{email}")
    frappe.db.commit()

    return {"status": "success", "message": "Đã đổi mật khẩu thành công"}
