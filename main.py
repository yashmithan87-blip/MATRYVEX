import tkinter as tk
from tkinter import messagebox
import sqlite3
import hashlib
import os

# DATABASE CONNECTION

conn = sqlite3.connect("database/matryvex.db")
cursor = conn.cursor()

cursor.execute("""
CREATE TABLE IF NOT EXISTS farmers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL
)
""")

conn.commit()


# PASSWORD SECURITY

def hash_password(password):
    salt = os.urandom(16)
    hashed = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode(),
        salt,
        200000
    )
    return salt.hex() + ":" + hashed.hex()


def verify_password(password, stored):
    salt_hex, hash_hex = stored.split(":")
    salt = bytes.fromhex(salt_hex)

    new_hash = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode(),
        salt,
        200000
    )

    return new_hash.hex() == hash_hex


# MAIN WINDOW

root = tk.Tk()
root.title("MATRYVEX")
root.geometry("900x650")
root.configure(bg="#102820")


def clear_window():
    for widget in root.winfo_children():
        widget.destroy()


def create_heading(text):
    tk.Label(
        root,
        text=text,
        font=("Arial", 26, "bold"),
        fg="#D4AF37",
        bg="#102820"
    ).pack(pady=25)


# REGISTRATION

def registration():

    clear_window()
    create_heading("FARMER REGISTRATION")

    fields = {}

    for label in ["Full Name", "Phone Number", "Password"]:
        tk.Label(
            root,
            text=label,
            font=("Arial", 12),
            fg="white",
            bg="#102820"
        ).pack()

        entry = tk.Entry(
            root,
            font=("Arial", 13),
            width=30,
            show="*" if label == "Password" else ""
        )

        entry.pack(pady=8)
        fields[label] = entry

    def register_user():

        name = fields["Full Name"].get().strip()
        phone = fields["Phone Number"].get().strip()
        password = fields["Password"].get()

        if not name or not phone or not password:
            messagebox.showerror(
                "Error", "Please fill all fields"
            )
            return

        if len(password) < 8:
            messagebox.showerror(
                "Error", "Password must contain at least 8 characters"
            )
            return

        try:
            cursor.execute(
                "INSERT INTO farmers (name, phone, password) VALUES (?, ?, ?)",
                (name, phone, hash_password(password))
            )

            conn.commit()

            messagebox.showinfo(
                "Success", "Registration completed!"
            )

            login()

        except sqlite3.IntegrityError:
            messagebox.showerror(
                "Error", "Phone number already registered"
            )

    tk.Button(
        root,
        text="REGISTER",
        width=22,
        bg="#D4AF37",
        command=register_user
    ).pack(pady=20)

    tk.Button(
        root,
        text="BACK",
        command=home
    ).pack()


# LOGIN

def login():

    clear_window()
    create_heading("FARMER LOGIN")

    tk.Label(
        root,
        text="Phone Number",
        fg="white",
        bg="#102820"
    ).pack()

    phone = tk.Entry(root, width=30)
    phone.pack(pady=10)

    tk.Label(
        root,
        text="Password",
        fg="white",
        bg="#102820"
    ).pack()

    password = tk.Entry(
        root,
        width=30,
        show="*"
    )
    password.pack(pady=10)

    def verify_login():

        cursor.execute(
            "SELECT * FROM farmers WHERE phone=?",
            (phone.get().strip(),)
        )

        user = cursor.fetchone()

        if user and verify_password(password.get(), user[3]):

            messagebox.showinfo(
                "Success", "Login successful!"
            )

            dashboard(user[1])

        else:
            messagebox.showerror(
                "Login Failed",
                "Invalid phone number or password"
            )

    tk.Button(
        root,
        text="LOGIN",
        width=22,
        bg="#D4AF37",
        command=verify_login
    ).pack(pady=20)

    tk.Button(
        root,
        text="BACK",
        command=home
    ).pack()


# FARMER DASHBOARD

def dashboard(name):

    clear_window()

    create_heading("FARMER DASHBOARD")

    tk.Label(
        root,
        text="Welcome, " + name,
        font=("Arial", 18, "bold"),
        fg="white",
        bg="#102820"
    ).pack(pady=20)

    options = [
        "Crop Information",
        "Soil Information",
        "Material Lifecycle",
        "Smart Crop Suggestions",
        "Language Selection"
    ]

    for option in options:

        tk.Button(
            root,
            text=option,
            width=30,
            bg="#D4AF37",
            command=lambda x=option: messagebox.showinfo(
                "MATRYVEX", x + " module coming next"
            )
        ).pack(pady=8)

    tk.Button(
        root,
        text="LOGOUT",
        bg="#B22222",
        fg="white",
        command=home
    ).pack(pady=20)


# HOME PAGE

def home():

    clear_window()

    create_heading("MATRYVEX")

    tk.Label(
        root,
        text="Know the material and know its next life.",
        font=("Arial", 14),
        fg="white",
        bg="#102820"
    ).pack(pady=10)

    tk.Label(
        root,
        text="AGRICULTURE TECHNOLOGY PLATFORM",
        font=("Arial", 17, "bold"),
        fg="white",
        bg="#102820"
    ).pack(pady=30)

    tk.Button(
        root,
        text="FARMER REGISTRATION",
        width=30,
        bg="#D4AF37",
        command=registration
    ).pack(pady=12)

    tk.Button(
        root,
        text="FARMER LOGIN",
        width=30,
        bg="#D4AF37",
        command=login
    ).pack(pady=12)

    tk.Button(
        root,
        text="EXIT",
        width=20,
        bg="#B22222",
        fg="white",
        command=root.destroy
    ).pack(pady=30)


home()
root.mainloop()

conn.close()
