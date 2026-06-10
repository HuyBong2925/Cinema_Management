# pyrefly: ignore [missing-import]
import frappe

def setup_all():
    print("Starting metadata setup for Cinema Management...")
    create_roles()
    create_doctypes()
    print("Setup completed!")

def create_roles():
    roles = [
        "Cinema Admin",
        "Staff POS",
        "Inventory Staff",
        "Customer"
    ]
    for role in roles:
        if not frappe.db.exists("Role", role):
            try:
                frappe.get_doc({
                    "doctype": "Role",
                    "role_name": role
                }).insert(ignore_permissions=True)
                print(f"[SUCCESS] Role '{role}' created.")
            except Exception as e:
                print(f"[ERROR] Failed to create role '{role}': {e}")
        else:
            print(f"[SKIP] Role '{role}' already exists.")

def create_doctypes():
    doctypes = [
        # ==========================================
        # 1. BASE NORMAL DOCTYPES (No Table Fields)
        # ==========================================
        {
            "doctype": "DocType",
            "name": "Profile",
            "module": "Cinema Management",
            "custom": 0,
            "fields": [
                {"fieldname": "user", "label": "User", "fieldtype": "Link", "options": "User", "reqd": 1, "in_list_view": 1},
                {"fieldname": "full_name", "label": "Full Name", "fieldtype": "Data", "in_list_view": 1},
                {"fieldname": "phone", "label": "Phone", "fieldtype": "Data"},
                {"fieldname": "member_card_no", "label": "Member Card No", "fieldtype": "Data", "in_list_view": 1},
                {"fieldname": "rank_points", "label": "Rank Points", "fieldtype": "Int", "default": "0"},
                {"fieldname": "membership_rank", "label": "Membership Rank", "fieldtype": "Select", "options": "Silver\nGold\nDiamond", "default": "Silver"}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Movie",
            "module": "Cinema Management",
            "custom": 0,
            "fields": [
                {"fieldname": "title", "label": "Title", "fieldtype": "Data", "reqd": 1, "in_list_view": 1},
                {"fieldname": "tmdb_id", "label": "TMDB ID", "fieldtype": "Int", "in_list_view": 1},
                {"fieldname": "description", "label": "Description", "fieldtype": "Text Editor"},
                {"fieldname": "duration", "label": "Duration (mins)", "fieldtype": "Int", "in_list_view": 1},
                {"fieldname": "release_date", "label": "Release Date", "fieldtype": "Date", "in_list_view": 1},
                {"fieldname": "poster_url", "label": "Poster URL", "fieldtype": "Data"},
                {"fieldname": "trailer_url", "label": "Trailer URL", "fieldtype": "Data"},
                {"fieldname": "age_restriction", "label": "Age Restriction", "fieldtype": "Select", "options": "P\nK\nT13\nT16\nT18"},
                {"fieldname": "language", "label": "Language", "fieldtype": "Data"},
                {"fieldname": "status", "label": "Status", "fieldtype": "Select", "options": "Sắp chiếu\nĐang chiếu\nNgừng chiếu", "default": "Sắp chiếu", "in_list_view": 1}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Cinema",
            "module": "Cinema Management",
            "custom": 0,
            "fields": [
                {"fieldname": "cinema_name", "label": "Name", "fieldtype": "Data", "reqd": 1, "in_list_view": 1},
                {"fieldname": "address", "label": "Address", "fieldtype": "Data"}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Cinema Room",
            "module": "Cinema Management",
            "custom": 0,
            "fields": [
                {"fieldname": "cinema", "label": "Cinema", "fieldtype": "Link", "options": "Cinema", "reqd": 1, "in_list_view": 1},
                {"fieldname": "room_name", "label": "Room Name", "fieldtype": "Data", "reqd": 1, "in_list_view": 1},
                {"fieldname": "screen_type", "label": "Screen Type", "fieldtype": "Select", "options": "2D\n3D\nIMAX", "default": "2D", "in_list_view": 1}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Cinema Seat",
            "module": "Cinema Management",
            "custom": 0,
            "fields": [
                {"fieldname": "room", "label": "Room", "fieldtype": "Link", "options": "Cinema Room", "reqd": 1, "in_list_view": 1},
                {"fieldname": "row_char", "label": "Row", "fieldtype": "Data", "reqd": 1, "in_list_view": 1},
                {"fieldname": "seat_number", "label": "Number", "fieldtype": "Int", "reqd": 1, "in_list_view": 1},
                {"fieldname": "seat_type", "label": "Seat Type", "fieldtype": "Select", "options": "Standard\nVIP\nSweetbox", "default": "Standard", "in_list_view": 1}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Showtime",
            "module": "Cinema Management",
            "custom": 0,
            "fields": [
                {"fieldname": "movie", "label": "Movie", "fieldtype": "Link", "options": "Movie", "reqd": 1, "in_list_view": 1},
                {"fieldname": "room", "label": "Room", "fieldtype": "Link", "options": "Cinema Room", "reqd": 1, "in_list_view": 1},
                {"fieldname": "start_time", "label": "Start Time", "fieldtype": "Datetime", "reqd": 1, "in_list_view": 1},
                {"fieldname": "end_time", "label": "End Time", "fieldtype": "Datetime", "reqd": 1, "in_list_view": 1},
                {"fieldname": "base_price", "label": "Base Price", "fieldtype": "Currency", "reqd": 1}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Showtime Seat",
            "module": "Cinema Management",
            "custom": 0,
            "fields": [
                {"fieldname": "showtime", "label": "Showtime", "fieldtype": "Link", "options": "Showtime", "reqd": 1, "in_list_view": 1},
                {"fieldname": "seat", "label": "Seat", "fieldtype": "Link", "options": "Cinema Seat", "reqd": 1, "in_list_view": 1},
                {"fieldname": "status", "label": "Status", "fieldtype": "Select", "options": "Empty\nBooking\nReserved\nMaintenance", "default": "Empty", "in_list_view": 1},
                {"fieldname": "locked_by_user", "label": "Locked By User", "fieldtype": "Link", "options": "User"},
                {"fieldname": "locked_until", "label": "Locked Until", "fieldtype": "Datetime"}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Product",
            "module": "Cinema Management",
            "custom": 0,
            "fields": [
                {"fieldname": "product_name", "label": "Product Name", "fieldtype": "Data", "reqd": 1, "in_list_view": 1},
                {"fieldname": "price", "label": "Price", "fieldtype": "Currency", "reqd": 1, "in_list_view": 1},
                {"fieldname": "stock_quantity", "label": "Stock Quantity", "fieldtype": "Int", "read_only": 1, "default": "0", "in_list_view": 1, "depends_on": "eval:doc.is_combo==0"},
                {"fieldname": "min_stock_alert", "label": "Min Stock Alert", "fieldtype": "Int", "default": "0", "depends_on": "eval:doc.is_combo==0"},
                {"fieldname": "is_combo", "label": "Is Combo", "fieldtype": "Check", "default": "0"},
                {"fieldname": "combo_items", "label": "Combo Items", "fieldtype": "Table", "options": "Product Bundle Item", "depends_on": "eval:doc.is_combo==1"}
            ]
        },

        # ==========================================
        # 2. CHILD TABLES (Link to Base Normal)
        # ==========================================
        {
            "doctype": "DocType",
            "name": "Product Bundle Item",
            "module": "Cinema Management",
            "custom": 0,
            "istable": 1,
            "fields": [
                {"fieldname": "product", "label": "Product", "fieldtype": "Link", "options": "Product", "reqd": 1, "in_list_view": 1},
                {"fieldname": "qty", "label": "Quantity", "fieldtype": "Int", "reqd": 1, "default": "1", "in_list_view": 1}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Ticket",
            "module": "Cinema Management",
            "custom": 0,
            "istable": 1,
            "fields": [
                {"fieldname": "showtime_seat", "label": "Showtime Seat", "fieldtype": "Link", "options": "Showtime Seat", "reqd": 1, "in_list_view": 1},
                {"fieldname": "ticket_price", "label": "Ticket Price", "fieldtype": "Currency", "in_list_view": 1},
                {"fieldname": "qr_code", "label": "QR Code", "fieldtype": "Data", "in_list_view": 1},
                {"fieldname": "status", "label": "Status", "fieldtype": "Select", "options": "Valid\nCheckedIn\nRefunded", "default": "Valid", "in_list_view": 1}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Order Detail Product",
            "module": "Cinema Management",
            "custom": 0,
            "istable": 1,
            "fields": [
                {"fieldname": "product", "label": "Product", "fieldtype": "Link", "options": "Product", "reqd": 1, "in_list_view": 1},
                {"fieldname": "quantity", "label": "Quantity", "fieldtype": "Int", "reqd": 1, "in_list_view": 1, "default": "1"},
                {"fieldname": "price", "label": "Price", "fieldtype": "Currency", "in_list_view": 1}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Inventory Receipt Item",
            "module": "Cinema Management",
            "custom": 0,
            "istable": 1,
            "fields": [
                {"fieldname": "product", "label": "Product", "fieldtype": "Link", "options": "Product", "reqd": 1, "in_list_view": 1},
                {"fieldname": "quantity", "label": "Quantity", "fieldtype": "Int", "reqd": 1, "in_list_view": 1},
                {"fieldname": "unit_price", "label": "Unit Price", "fieldtype": "Currency", "in_list_view": 1},
                {"fieldname": "expiry_date", "label": "Expiry Date", "fieldtype": "Date", "in_list_view": 1},
                {"fieldname": "batch_number", "label": "Batch Number", "fieldtype": "Data", "in_list_view": 1}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Inventory Issue Item",
            "module": "Cinema Management",
            "custom": 0,
            "istable": 1,
            "fields": [
                {"fieldname": "product", "label": "Product", "fieldtype": "Link", "options": "Product", "reqd": 1, "in_list_view": 1},
                {"fieldname": "quantity", "label": "Quantity", "fieldtype": "Int", "reqd": 1, "in_list_view": 1}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Inventory Audit Item",
            "module": "Cinema Management",
            "custom": 0,
            "istable": 1,
            "fields": [
                {"fieldname": "product", "label": "Product", "fieldtype": "Link", "options": "Product", "reqd": 1, "in_list_view": 1},
                {"fieldname": "system_quantity", "label": "System Quantity", "fieldtype": "Int", "read_only": 1, "in_list_view": 1},
                {"fieldname": "actual_quantity", "label": "Actual Quantity", "fieldtype": "Int", "reqd": 1, "in_list_view": 1},
                {"fieldname": "discrepancy_reason", "label": "Discrepancy Reason", "fieldtype": "Data", "in_list_view": 1}
            ]
        },
        
        # ==========================================
        # 3. SUBMITTABLE DOCTYPES (Parent containing Child Tables)
        # ==========================================
        {
            "doctype": "DocType",
            "name": "Order",
            "module": "Cinema Management",
            "custom": 0,
            "is_submittable": 1,
            "fields": [
                {"fieldname": "customer", "label": "Customer", "fieldtype": "Link", "options": "User", "in_list_view": 1},
                {"fieldname": "staff_in_charge", "label": "Staff In Charge", "fieldtype": "Link", "options": "User"},
                {"fieldname": "total_price", "label": "Total Price", "fieldtype": "Currency", "read_only": 1},
                {"fieldname": "discount_amount", "label": "Discount Amount", "fieldtype": "Currency", "default": "0"},
                {"fieldname": "final_amount", "label": "Final Amount", "fieldtype": "Currency", "read_only": 1, "in_list_view": 1},
                {"fieldname": "points_earned", "label": "Points Earned", "fieldtype": "Int", "read_only": 1},
                {"fieldname": "order_date", "label": "Order Date", "fieldtype": "Datetime", "reqd": 1, "in_list_view": 1},
                {"fieldname": "payment_status", "label": "Payment Status", "fieldtype": "Select", "options": "Pending\nPaid\nCancelled", "default": "Pending", "in_list_view": 1},
                {"fieldname": "tickets", "label": "Tickets", "fieldtype": "Table", "options": "Ticket"},
                {"fieldname": "concessions", "label": "Concessions", "fieldtype": "Table", "options": "Order Detail Product"}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Inventory Receipt",
            "module": "Cinema Management",
            "custom": 0,
            "is_submittable": 1,
            "fields": [
                {"fieldname": "supplier", "label": "Supplier", "fieldtype": "Data", "in_list_view": 1},
                {"fieldname": "receipt_date", "label": "Receipt Date", "fieldtype": "Datetime", "reqd": 1, "in_list_view": 1},
                {"fieldname": "status", "label": "Status", "fieldtype": "Select", "options": "Draft\nCompleted", "default": "Draft", "in_list_view": 1},
                {"fieldname": "items", "label": "Items", "fieldtype": "Table", "options": "Inventory Receipt Item"}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Inventory Issue",
            "module": "Cinema Management",
            "custom": 0,
            "is_submittable": 1,
            "fields": [
                {"fieldname": "issue_date", "label": "Issue Date", "fieldtype": "Datetime", "reqd": 1, "in_list_view": 1},
                {"fieldname": "reason", "label": "Reason", "fieldtype": "Select", "options": "POS Supply\nWastage", "reqd": 1, "in_list_view": 1},
                {"fieldname": "status", "label": "Status", "fieldtype": "Select", "options": "Draft\nCompleted", "default": "Draft", "in_list_view": 1},
                {"fieldname": "items", "label": "Items", "fieldtype": "Table", "options": "Inventory Issue Item"}
            ]
        },
        {
            "doctype": "DocType",
            "name": "Inventory Audit",
            "module": "Cinema Management",
            "custom": 0,
            "is_submittable": 1,
            "fields": [
                {"fieldname": "audit_date", "label": "Audit Date", "fieldtype": "Datetime", "reqd": 1, "in_list_view": 1},
                {"fieldname": "status", "label": "Status", "fieldtype": "Select", "options": "Draft\nCompleted", "default": "Draft", "in_list_view": 1},
                {"fieldname": "items", "label": "Items", "fieldtype": "Table", "options": "Inventory Audit Item"}
            ]
        }
    ]

    for dt in doctypes:
        dt_name = dt.get("name")
        if not frappe.db.exists("DocType", dt_name):
            try:
                # Need to use ignore_permissions=True to bypass authorization checks when executed via bench script
                doc = frappe.get_doc(dt)
                doc.insert(ignore_permissions=True)
                print(f"[SUCCESS] DocType '{dt_name}' created.")
            except Exception as e:
                print(f"[ERROR] Failed to create DocType '{dt_name}': {str(e)}")
        else:
            print(f"[SKIP] DocType '{dt_name}' already exists.")

if __name__ == "__main__":
    setup_all()
