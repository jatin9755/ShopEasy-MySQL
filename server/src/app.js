import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "./db.js";
import { auth, adminOnly, asyncRoute } from "./middleware.js";
dotenv.config();
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || true }));
app.use(express.json());
const router = express.Router();
const ok = (res, data, status = 200) => res.status(status).json(data);
const money = (n) => Number(n);

router.post(
  "/auth/register",
  asyncRoute(async (req, res) => {
    const { name, email, password } = req.body;
    if (
      !name?.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "") ||
      !password ||
      password.length < 6
    )
      return ok(
        res,
        {
          message:
            "Enter a name, valid email and password of at least 6 characters",
        },
        400,
      );
    const [exists] = await pool.query("SELECT id FROM users WHERE email=?", [
      email.toLowerCase(),
    ]);
    if (exists.length)
      return ok(res, { message: "Email already registered" }, 409);
    const hash = await bcrypt.hash(password, 10);
    const [r] = await pool.query(
      "INSERT INTO users(name,email,password_hash) VALUES(?,?,?)",
      [name.trim(), email.toLowerCase(), hash],
    );
    ok(
      res,
      {
        message: "Account created",
        user: {
          id: r.insertId,
          name,
          email: email.toLowerCase(),
          role: "customer",
        },
      },
      201,
    );
  }),
);
router.post(
  "/auth/login",
  asyncRoute(async (req, res) => {
    const { email, password } = req.body;
    const [rows] = await pool.query("SELECT * FROM users WHERE email=?", [
      String(email || "").toLowerCase(),
    ]);
    if (
      !rows.length ||
      !(await bcrypt.compare(password || "", rows[0].password_hash))
    )
      return ok(res, { message: "Invalid email or password" }, 401);
    const u = rows[0],
      token = jwt.sign(
        { id: u.id, name: u.name, email: u.email, role: u.role },
        process.env.JWT_SECRET,
        { expiresIn: "7d" },
      );
    ok(res, {
      token,
      user: { id: u.id, name: u.name, email: u.email, role: u.role },
    });
  }),
);
router.get(
  "/auth/me",
  auth,
  asyncRoute(async (req, res) => {
    const [r] = await pool.query(
      "SELECT id,name,email,role,phone,address FROM users WHERE id=?",
      [req.user.id],
    );
    if (!r.length) return ok(res, { message: "User not found" }, 404);
    ok(res, r[0]);
  }),
);

router.get(
  "/categories",
  asyncRoute(async (req, res) => {
    const [r] = await pool.query("SELECT * FROM categories ORDER BY name");
    ok(res, r);
  }),
);
router.post(
  "/categories",
  auth,
  adminOnly,
  asyncRoute(async (req, res) => {
    const name = req.body.name?.trim();
    if (!name) return ok(res, { message: "Category name required" }, 400);
    const [r] = await pool.query("INSERT INTO categories(name) VALUES(?)", [
      name,
    ]);
    ok(res, { id: r.insertId, name }, 201);
  }),
);
router.put(
  "/categories/:id",
  auth,
  adminOnly,
  asyncRoute(async (req, res) => {
    const name = req.body.name?.trim();
    if (!name) return ok(res, { message: "Category name required" }, 400);
    const [r] = await pool.query("UPDATE categories SET name=? WHERE id=?", [
      name,
      req.params.id,
    ]);
    if (!r.affectedRows) return ok(res, { message: "Category not found" }, 404);
    ok(res, { message: "Category updated" });
  }),
);
router.delete(
  "/categories/:id",
  auth,
  adminOnly,
  asyncRoute(async (req, res) => {
    const [r] = await pool.query("DELETE FROM categories WHERE id=?", [
      req.params.id,
    ]);
    if (!r.affectedRows) return ok(res, { message: "Category not found" }, 404);
    ok(res, { message: "Category deleted" });
  }),
);

router.get(
  "/products",
  asyncRoute(async (req, res) => {
    const { search = "", category = "", page = "1", sort = "" } = req.query;
    const limit = 8,
      p = Math.max(1, Number(page) || 1),
      offset = (p - 1) * limit;
    let where = " WHERE p.is_active=1",
      params = [];
    if (search) {
      where += " AND p.name LIKE ?";
      params.push(`%${search}%`);
    }
    if (category) {
      where += " AND p.category_id=?";
      params.push(Number(category));
    }
    const order =
      sort === "low"
        ? "p.price ASC"
        : sort === "high"
          ? "p.price DESC"
          : "p.created_at DESC";
    const [count] = await pool.query(
      `SELECT COUNT(*) total FROM products p ${where}`,
      params,
    );
    const [rows] = await pool.query(
      `SELECT p.*,c.name category_name FROM products p LEFT JOIN categories c ON c.id=p.category_id ${where} ORDER BY ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    ok(res, {
      products: rows,
      total: count[0].total,
      page: p,
      pages: Math.ceil(count[0].total / limit),
    });
  }),
);
router.get(
  "/products/:id",
  asyncRoute(async (req, res) => {
    const [r] = await pool.query(
      "SELECT p.*,c.name category_name FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=? AND p.is_active=1",
      [req.params.id],
    );
    if (!r.length) return ok(res, { message: "Product not found" }, 404);
    ok(res, r[0]);
  }),
);
router.post(
  "/products",
  auth,
  adminOnly,
  asyncRoute(async (req, res) => {
    const { name, description, price, stock, category_id, image_url } =
      req.body;
    if (!name?.trim() || !(Number(price) >= 0) || !(Number(stock) >= 0))
      return ok(
        res,
        { message: "Name, valid price and stock are required" },
        400,
      );
    const [r] = await pool.query(
      "INSERT INTO products(name,description,price,stock,category_id,image_url) VALUES(?,?,?,?,?,?)",
      [
        name,
        description || "",
        price,
        stock,
        category_id || null,
        image_url || "",
      ],
    );
    ok(res, { id: r.insertId, message: "Product created" }, 201);
  }),
);
router.put(
  "/products/:id",
  auth,
  adminOnly,
  asyncRoute(async (req, res) => {
    const {
      name,
      description,
      price,
      stock,
      category_id,
      image_url,
      is_active,
    } = req.body;
    if (!name?.trim() || !(Number(price) >= 0) || !(Number(stock) >= 0))
      return ok(
        res,
        { message: "Name, valid price and stock are required" },
        400,
      );
    const [r] = await pool.query(
      "UPDATE products SET name=?,description=?,price=?,stock=?,category_id=?,image_url=?,is_active=? WHERE id=?",
      [
        name,
        description || "",
        price,
        stock,
        category_id || null,
        image_url || "",
        is_active === false ? 0 : 1,
        req.params.id,
      ],
    );
    if (!r.affectedRows) return ok(res, { message: "Product not found" }, 404);
    ok(res, { message: "Product updated" });
  }),
);
router.delete(
  "/products/:id",
  auth,
  adminOnly,
  asyncRoute(async (req, res) => {
    const [r] = await pool.query("UPDATE products SET is_active=0 WHERE id=?", [
      req.params.id,
    ]);
    if (!r.affectedRows) return ok(res, { message: "Product not found" }, 404);
    ok(res, { message: "Product deactivated" });
  }),
);

router.get(
  "/cart",
  auth,
  asyncRoute(async (req, res) => {
    const [items] = await pool.query(
      `SELECT ci.id item_id,ci.quantity,p.id product_id,p.name,p.price,p.stock,p.image_url,
    (ci.quantity*p.price) line_total FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.user_id=? ORDER BY ci.id DESC`,
      [req.user.id],
    );
    ok(res, {
      items,
      total: items.reduce((s, x) => s + x.line_total, 0),
      count: items.reduce((s, x) => s + x.quantity, 0),
    });
  }),
);
router.post(
  "/cart",
  auth,
  asyncRoute(async (req, res) => {
    const productId = Number(req.body.productId),
      quantity = Math.max(1, Number(req.body.quantity) || 1);
    const [p] = await pool.query(
      "SELECT id,stock,is_active FROM products WHERE id=?",
      [productId],
    );
    if (!p.length || !p[0].is_active)
      return ok(res, { message: "Product unavailable" }, 404);
    const [old] = await pool.query(
      "SELECT quantity FROM cart_items WHERE user_id=? AND product_id=?",
      [req.user.id, productId],
    );
    if ((old[0]?.quantity || 0) + quantity > p[0].stock)
      return ok(
        res,
        { message: "Requested quantity exceeds available stock" },
        400,
      );
    await pool.query(
      "INSERT INTO cart_items(user_id,product_id,quantity) VALUES(?,?,?) ON DUPLICATE KEY UPDATE quantity=quantity+VALUES(quantity)",
      [req.user.id, productId, quantity],
    );
    ok(res, { message: "Added to cart" }, 201);
  }),
);
router.put(
  "/cart/:itemId",
  auth,
  asyncRoute(async (req, res) => {
    const q = Number(req.body.quantity);
    if (!Number.isInteger(q) || q < 1)
      return ok(res, { message: "Quantity must be at least 1" }, 400);
    const [r] = await pool.query(
      "UPDATE cart_items ci JOIN products p ON p.id=ci.product_id SET ci.quantity=? WHERE ci.id=? AND ci.user_id=? AND ?<=p.stock",
      [q, req.params.itemId, req.user.id, q],
    );
    if (!r.affectedRows)
      return ok(
        res,
        { message: "Cart item not found or quantity exceeds stock" },
        400,
      );
    ok(res, { message: "Cart updated" });
  }),
);
router.delete(
  "/cart/:itemId",
  auth,
  asyncRoute(async (req, res) => {
    const [r] = await pool.query(
      "DELETE FROM cart_items WHERE id=? AND user_id=?",
      [req.params.itemId, req.user.id],
    );
    if (!r.affectedRows)
      return ok(res, { message: "Cart item not found" }, 404);
    ok(res, { message: "Item removed" });
  }),
);

router.post(
  "/orders",
  auth,
  asyncRoute(async (req, res) => {
    const {
      shipping_name,
      shipping_phone,
      shipping_address,
      shipping_city,
      shipping_pin,
    } = req.body;
    if (
      !shipping_name?.trim() ||
      !/^\+?[0-9\s-]{10,15}$/.test(shipping_phone || "") ||
      !shipping_address?.trim() ||
      !shipping_city?.trim() ||
      !/^\d{6}$/.test(String(shipping_pin || ""))
    ) {
      return ok(
        res,
        {
          message:
            "Enter valid name, phone, address, city and 6-digit PIN code",
        },
        400,
      );
    }
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [items] = await conn.query(
        "SELECT ci.product_id,ci.quantity,p.name,p.price,p.stock,p.is_active FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.user_id=? FOR UPDATE",
        [req.user.id],
      );
      if (!items.length)
        throw Object.assign(new Error("Your cart is empty"), { status: 400 });
      for (const x of items)
        if (!x.is_active || x.quantity > x.stock)
          throw Object.assign(new Error(`Insufficient stock for ${x.name}`), {
            status: 400,
          });
      const total = items.reduce((s, x) => s + x.quantity * money(x.price), 0);
      const [o] = await conn.query(
        'INSERT INTO orders(user_id,total_amount,shipping_name,shipping_phone,shipping_address,shipping_city,shipping_pin,payment_method) VALUES(?,?,?,?,?,?,?,"COD")',
        [
          req.user.id,
          total,
          shipping_name,
          shipping_phone,
          shipping_address,
          shipping_city,
          shipping_pin,
        ],
      );
      for (const x of items) {
        await conn.query(
          "INSERT INTO order_items(order_id,product_id,product_name,quantity,unit_price) VALUES(?,?,?,?,?)",
          [o.insertId, x.product_id, x.name, x.quantity, x.price],
        );
        await conn.query("UPDATE products SET stock=stock-? WHERE id=?", [
          x.quantity,
          x.product_id,
        ]);
      }
      await conn.query("DELETE FROM cart_items WHERE user_id=?", [req.user.id]);
      await conn.commit();
      ok(res, {
        message: "Order placed successfully",
        orderId: o.insertId,
        total,
      });
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  }),
);
router.get(
  "/orders",
  auth,
  asyncRoute(async (req, res) => {
    const [r] = await pool.query(
      "SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC",
      [req.user.id],
    );
    ok(res, r);
  }),
);
router.get(
  "/orders/:id",
  auth,
  asyncRoute(async (req, res) => {
    const [o] = await pool.query("SELECT * FROM orders WHERE id=?", [
      req.params.id,
    ]);
    if (!o.length) return ok(res, { message: "Order not found" }, 404);
    if (req.user.role !== "admin" && o[0].user_id !== req.user.id)
      return ok(res, { message: "Forbidden" }, 403);
    const [items] = await pool.query(
      "SELECT * FROM order_items WHERE order_id=?",
      [req.params.id],
    );
    ok(res, { ...o[0], items });
  }),
);
router.get(
  "/admin/orders",
  auth,
  adminOnly,
  asyncRoute(async (req, res) => {
    const [r] = await pool.query(
      "SELECT o.*,u.name customer_name,u.email customer_email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC",
    );
    ok(res, r);
  }),
);
router.patch(
  "/admin/orders/:id/status",
  auth,
  adminOnly,
  asyncRoute(async (req, res) => {
    const allowed = ["Placed", "Shipped", "Delivered", "Cancelled"],
      status = req.body.status;
    if (!allowed.includes(status))
      return ok(res, { message: "Invalid order status" }, 400);
    const [old] = await pool.query("SELECT status FROM orders WHERE id=?", [
      req.params.id,
    ]);
    if (!old.length) return ok(res, { message: "Order not found" }, 404);
    if (old[0].status === "Cancelled" && status !== "Cancelled")
      return ok(res, { message: "Cancelled orders cannot be reopened" }, 400);
    if (status === "Cancelled" && old[0].status !== "Cancelled") {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [it] = await conn.query(
          "SELECT product_id,quantity FROM order_items WHERE order_id=? FOR UPDATE",
          [req.params.id],
        );
        for (const x of it)
          if (x.product_id)
            await conn.query("UPDATE products SET stock=stock+? WHERE id=?", [
              x.quantity,
              x.product_id,
            ]);
        await conn.query("UPDATE orders SET status=? WHERE id=?", [
          status,
          req.params.id,
        ]);
        await conn.commit();
      } catch (e) {
        await conn.rollback();
        throw e;
      } finally {
        conn.release();
      }
    } else
      await pool.query("UPDATE orders SET status=? WHERE id=?", [
        status,
        req.params.id,
      ]);
    ok(res, { message: "Order status updated" });
  }),
);
router.get(
  "/admin/stats",
  auth,
  adminOnly,
  asyncRoute(async (req, res) => {
    const [[products]] = await pool.query(
      "SELECT COUNT(*) total FROM products WHERE is_active=1",
    );
    const [[orders]] = await pool.query("SELECT COUNT(*) total FROM orders");
    const [[customers]] = await pool.query(
      "SELECT COUNT(*) total FROM users WHERE role='customer'",
    );
    const [[sales]] = await pool.query(
      "SELECT COALESCE(SUM(total_amount),0) total FROM orders WHERE status!='Cancelled'",
    );
    const [[lowStock]] = await pool.query(
      "SELECT COUNT(*) total FROM products WHERE is_active=1 AND stock<5",
    );
    ok(res, {
      products: products.total,
      orders: orders.total,
      customers: customers.total,
      sales: sales.total,
      lowStock: lowStock.total,
    });
  }),
);
app.use("/api", router);
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use((err, req, res, next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ message: err.message || "Internal server error" });
});
const port = process.env.PORT || 5000;
app.listen(port, () =>
  console.log(`ShopEasy API running on http://localhost:${port}`),
);
