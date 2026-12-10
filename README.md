# ShopEasy – Full-Stack E-Commerce Application

A beginner-friendly internship MVP built with React, Node.js, Express and MySQL.
It implements the main requirements in the supplied scope document: authentication,
product catalogue/search/filter/pagination, cart, COD checkout, customer order history,
admin product/category/order management and dashboard statistics.

## Technology
- Frontend: React + Vite + CSS
- Backend: Node.js + Express
- Database: MySQL 8+
- Authentication: JWT + bcrypt
- SQL: mysql2/promise with parameterized queries

## Requirements
- Node.js 18+
- MySQL 8+

## 1. Database setup
Create a database and tables:

```bash
mysql -u root -p < server/schema.sql
```

Edit `server/.env` using `server/.env.example` as a template.

## 2. Backend setup
```bash
cd server
npm install
npm run seed
npm run dev
```
API runs at http://localhost:5000

Seeded admin:
- Email: admin@shopeasy.com
- Password: Admin@123

Seeded customer:
- Email: customer@shopeasy.com
- Password: Customer@123

Change these demo passwords before using outside a local learning environment.

## 3. Frontend setup
In a second terminal:
```bash
cd client
npm install
npm run dev
```
Open the Vite URL shown in the terminal (normally http://localhost:5173).

## Main features
- Register/login/logout and JWT-protected APIs
- Customer/admin roles enforced on the server
- Product listing, search, category filtering, sorting and pagination
- Product details and stock availability
- Persistent cart in MySQL for signed-in users
- COD checkout with shipping address validation
- Order history and order detail
- Admin dashboard counts and sales total
- Admin product/category CRUD and order status updates
- Responsive layout and user feedback

## API overview
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/products`, `GET /api/products/:id`, `POST/PUT/DELETE /api/products`
- `GET /api/categories`, `POST/PUT/DELETE /api/categories`
- `GET/POST /api/cart`, `PUT/DELETE /api/cart/:itemId`
- `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`
- `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status`
- `GET /api/admin/stats`

## Notes
- Checkout uses a MySQL transaction: create order/items, reduce stock, and clear cart.
- No real payment gateway is included; payment method is Cash on Delivery only, as specified.
- Email/SMS, coupons, GST, courier integration and cloud deployment are outside the MVP scope.
- This is an educational starter project. Review and understand the code before submission.
