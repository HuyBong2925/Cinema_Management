# pyrefly: ignore [missing-import]
import frappe
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os
from dotenv import load_dotenv  # pyrefly: ignore [missing-import]

env_path = os.path.join(frappe.utils.get_bench_path(), "..", ".env")
load_dotenv(env_path)


def send_email_helper(to_email, subject, html_content):
    sender_email = os.getenv("EMAIL_HOST_USER")
    sender_password = os.getenv("EMAIL_HOST_PASSWORD")

    if not sender_email or not sender_password:
        frappe.log_error("Thiếu cấu hình Email trong file .env")
        return False

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"CINEMASYS <{sender_email}>"
    msg["To"] = to_email

    part = MIMEText(html_content, "html")
    msg.attach(part)

    try:
        server = smtplib.SMTP_SSL("smtp.gmail.com", 465)
        server.login(sender_email, sender_password)
        server.sendmail(sender_email, to_email, msg.as_string())
        server.quit()
        return True
    except Exception as e:
        frappe.log_error(f"Lỗi gửi email đến {to_email}: {str(e)}", "Email Error")
        return False


def send_ticket_email(order_name, to_email=None):
    try:
        order = frappe.get_doc("Order", order_name)

        if not to_email:
            if order.customer and order.customer != "Guest":
                user = frappe.get_doc("User", order.customer)
                to_email = user.email

        if not to_email:
            return False

        # Get first ticket info to get showtime
        if not order.tickets:
            return False

        first_ticket = order.tickets[0]
        st_seat = frappe.get_doc("Showtime Seat", first_ticket.showtime_seat)
        showtime = frappe.get_doc("Showtime", st_seat.showtime)
        movie = frappe.get_doc("Movie", showtime.movie)
        room = frappe.get_doc("Cinema Room", showtime.room)

        seats_list = []
        for t in order.tickets:
            s_seat_link = frappe.get_doc("Showtime Seat", t.showtime_seat)
            c_seat = frappe.get_doc("Cinema Seat", s_seat_link.seat)
            seats_list.append(f"{c_seat.row_char}{c_seat.seat_number}")

        concessions_list = []
        if hasattr(order, "concessions") and order.concessions:
            for c in order.concessions:
                prod = frappe.get_doc("Product", c.product)
                concessions_list.append(f"{c.quantity}x {prod.product_name}")

        qr_url = f"https://api.qrserver.com/v1/create-qr-code/?size=200x200&data={order.name}"

        html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #ddd; border-radius: 8px; overflow: hidden;">
            <div style="background-color: #facc15; padding: 20px; text-align: center;">
                <h1 style="color: #111827; margin: 0;">CINEMASYS</h1>
                <p style="color: #111827; margin: 5px 0 0 0;">Vé điện tử của bạn</p>
            </div>
            
            <div style="padding: 20px; background-color: #ffffff;">
                <h2 style="color: #111827; text-align: center;">{movie.title}</h2>
                <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
                
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        <td style="padding: 8px 0; color: #6b7280;">Mã đơn hàng:</td>
                        <td style="padding: 8px 0; font-weight: bold; text-align: right; color: #111827;">{order.name}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 0; color: #6b7280;">Suất chiếu:</td>
                        <td style="padding: 8px 0; font-weight: bold; text-align: right; color: #111827;">{showtime.start_time.strftime('%H:%M - %d/%m/%Y')}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 0; color: #6b7280;">Rạp / Phòng:</td>
                        <td style="padding: 8px 0; font-weight: bold; text-align: right; color: #111827;">{room.room_name}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 0; color: #6b7280;">Ghế:</td>
                        <td style="padding: 8px 0; font-weight: bold; text-align: right; color: #eab308; font-size: 18px;">{', '.join(seats_list)}</td>
                    </tr>
                    {f'''
                    <tr>
                        <td style="padding: 8px 0; color: #6b7280;">Bắp nước:</td>
                        <td style="padding: 8px 0; font-weight: bold; text-align: right; color: #111827;">{', '.join(concessions_list)}</td>
                    </tr>
                    ''' if concessions_list else ''}
                </table>
                
                <div style="text-align: center; margin-top: 30px;">
                    <p style="color: #6b7280; font-size: 14px; margin-bottom: 10px;">Vui lòng đưa mã QR này cho nhân viên để soát vé</p>
                    <img src="{qr_url}" alt="QR Code" style="border: 2px solid #facc15; padding: 10px; border-radius: 8px;" />
                </div>
            </div>
            
            <div style="background-color: #111827; padding: 15px; text-align: center;">
                <p style="color: #9ca3af; font-size: 12px; margin: 0;">© 2026 CinemaSys. Cảm ơn bạn đã lựa chọn dịch vụ của chúng tôi!</p>
            </div>
        </div>
        """

        return send_email_helper(
            to_email, f"Vé Điện Tử - CINEMASYS - {movie.title}", html
        )
    except Exception as e:
        frappe.log_error(f"Lỗi tạo vé email: {str(e)}", "Email Error")
        return False
