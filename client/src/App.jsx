import React, { useEffect, useState } from "react";
const API = "http://localhost:5000/api";
const money = (n) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
function App() {
  const [token, setToken] = useState(localStorage.token || ""),
    [user, setUser] = useState(JSON.parse(localStorage.user || "null"));
  const [page, setPage] = useState("shop"),
    [products, setProducts] = useState([]),
    [categories, setCategories] = useState([]),
    [cart, setCart] = useState({ items: [], total: 0, count: 0 }),
    [orders, setOrders] = useState([]),
    [adminOrders, setAdminOrders] = useState([]),
    [stats, setStats] = useState(null);
  const [search, setSearch] = useState(""),
    [category, setCategory] = useState(""),
    [sort, setSort] = useState(""),
    [pg, setPg] = useState(1),
    [pages, setPages] = useState(1),
    [selected, setSelected] = useState(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" }),
    [checkout, setCheckout] = useState({
      shipping_name: "",
      shipping_phone: "",
      shipping_address: "",
      shipping_city: "",
      shipping_pin: "",
    });
  const [productForm, setProductForm] = useState({
      id: "",
      name: "",
      description: "",
      price: "",
      stock: "",
      category_id: "",
      image_url: "",
    }),
    [catName, setCatName] = useState("");
  const call = async (path, opts = {}) => {
    const r = await fetch(API + path, {
      ...opts,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(opts.headers || {}),
      },
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.message || "Request failed");
    return d;
  };
  const notify = (t) => {
    setMessage(t);
    setTimeout(() => setMessage(""), 3500);
  };
  const loadProducts = async () => {
    try {
      const q = new URLSearchParams({ search, category, page: pg, sort });
      const d = await call("/products?" + q);
      setProducts(d.products);
      setPages(Math.max(1, d.pages));
    } catch (e) {
      notify(e.message);
    }
  };
  const loadCart = async () => {
    if (token)
      try {
        setCart(await call("/cart"));
      } catch (e) {
        notify(e.message);
      }
  };
  const loadOrders = async () => {
    if (token)
      try {
        setOrders(await call("/orders"));
      } catch (e) {
        notify(e.message);
      }
  };
  const loadAdmin = async () => {
    if (token && user?.role === "admin")
      try {
        const [s, o] = await Promise.all([
          call("/admin/stats"),
          call("/admin/orders"),
        ]);
        setStats(s);
        setAdminOrders(o);
      } catch (e) {
        notify(e.message);
      }
  };
  useEffect(() => {
    call("/categories")
      .then(setCategories)
      .catch(() => {});
  }, []);
  useEffect(() => {
    loadProducts();
  }, [search, category, sort, pg]);
  useEffect(() => {
    loadCart();
  }, [token]);
  useEffect(() => {
    if (page === "orders") loadOrders();
    if (page === "admin") loadAdmin();
  }, [page, token]);
  const login = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await call("/auth/login", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setToken(d.token);
      setUser(d.user);
      localStorage.token = d.token;
      localStorage.user = JSON.stringify(d.user);
      setPage("shop");
      notify("Welcome back!");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const register = async (e) => {
    e.preventDefault();
    try {
      await call("/auth/register", {
        method: "POST",
        body: JSON.stringify(form),
      });
      notify("Account created. Please log in.");
      setPage("login");
    } catch (e) {
      notify(e.message);
    }
  };
  const logout = () => {
    setToken("");
    setUser(null);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setCart({ items: [], total: 0, count: 0 });
    setPage("shop");
    notify("Logged out");
  };
  const add = async (id) => {
    if (!token) {
      setPage("login");
      notify("Please log in to add items");
      return;
    }
    try {
      await call("/cart", {
        method: "POST",
        body: JSON.stringify({ productId: id, quantity: 1 }),
      });
      await loadCart();
      notify("Added to cart");
    } catch (e) {
      notify(e.message);
    }
  };
  const changeQty = async (id, q) => {
    try {
      await call("/cart/" + id, {
        method: "PUT",
        body: JSON.stringify({ quantity: q }),
      });
      await loadCart();
    } catch (e) {
      notify(e.message);
    }
  };
  const remove = async (id) => {
    try {
      await call("/cart/" + id, { method: "DELETE" });
      await loadCart();
    } catch (e) {
      notify(e.message);
    }
  };
  const checkoutOrder = async (e) => {
    e.preventDefault();
    try {
      const d = await call("/orders", {
        method: "POST",
        body: JSON.stringify(checkout),
      });
      notify("Order placed! Order #" + d.orderId);
      await loadCart();
      setPage("orders");
    } catch (e) {
      notify(e.message);
    }
  };
  const saveProduct = async (e) => {
    e.preventDefault();
    const body = {
      ...productForm,
      price: Number(productForm.price),
      stock: Number(productForm.stock),
      category_id: Number(productForm.category_id) || null,
    };
    try {
      await call("/products" + (productForm.id ? "/" + productForm.id : ""), {
        method: productForm.id ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      setProductForm({
        id: "",
        name: "",
        description: "",
        price: "",
        stock: "",
        category_id: "",
        image_url: "",
      });
      await loadProducts();
      notify("Product saved");
    } catch (e) {
      notify(e.message);
    }
  };
  const deleteProduct = async (id) => {
    if (!confirm("Deactivate this product?")) return;
    try {
      await call("/products/" + id, { method: "DELETE" });
      loadProducts();
      notify("Product deactivated");
    } catch (e) {
      notify(e.message);
    }
  };
  const addCategory = async (e) => {
    e.preventDefault();
    try {
      await call("/categories", {
        method: "POST",
        body: JSON.stringify({ name: catName }),
      });
      setCatName("");
      setCategories(await call("/categories"));
      notify("Category added");
    } catch (e) {
      notify(e.message);
    }
  };
  const status = async (id, value) => {
    try {
      await call("/admin/orders/" + id + "/status", {
        method: "PATCH",
        body: JSON.stringify({ status: value }),
      });
      loadAdmin();
      notify("Order status updated");
    } catch (e) {
      notify(e.message);
    }
  };
  const openProduct = (p) => {
    setSelected(p);
    setPage("detail");
  };
  const authForm = (isRegister) => (
    <form className="auth card" onSubmit={isRegister ? register : login}>
      <h2>{isRegister ? "Create account" : "Welcome back"}</h2>
      <p className="muted">
        {isRegister ? "Join ShopEasy today" : "Log in to continue shopping"}
      </p>
      {isRegister && (
        <input
          required
          placeholder="Full name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      )}
      <input
        required
        type="email"
        placeholder="Email address"
        value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })}
      />
      <input
        required
        minLength="6"
        type="password"
        placeholder="Password (min 6 characters)"
        value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })}
      />
      <button className="primary">
        {isRegister ? "Create account" : "Login"}
      </button>
      <p className="muted">
        {isRegister ? "Already have an account?" : "New to ShopEasy?"}{" "}
        <a onClick={() => setPage(isRegister ? "login" : "register")}>
          {isRegister ? "Login" : "Create account"}
        </a>
      </p>
    </form>
  );
  return (
    <>
      <header>
        <div className="nav wrap">
          <a className="brand" onClick={() => setPage("shop")}>
            Shop<span>Easy.</span>
          </a>
          <div className="navlinks">
            <a onClick={() => setPage("shop")}>Shop</a>
            {token && (
              <>
                <a onClick={() => setPage("orders")}>My Orders</a>
                <a onClick={() => setPage("cart")}>
                  Cart <b className="count">{cart.count || 0}</b>
                </a>
                {user?.role === "admin" && (
                  <a onClick={() => setPage("admin")}>Admin</a>
                )}
              </>
            )}
          </div>
          <div className="account">
            {user ? (
              <>
                <span className="welcome">Hi, {user.name.split(" ")[0]}</span>
                <button className="outline small" onClick={logout}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <button
                  className="outline small"
                  onClick={() => setPage("login")}
                >
                  Login
                </button>
                <button
                  className="primary small"
                  onClick={() => setPage("register")}
                >
                  Sign up
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="wrap main">
        {message && (
          <div className="toast">
            {message}
            <button onClick={() => setMessage("")}>×</button>
          </div>
        )}
        {page === "shop" && (
          <>
            <section className="hero">
              <div>
                <span className="eyebrow">THE EVERYDAY STORE</span>
                <h1>
                  Good finds.
                  <br />
                  <em>Great prices.</em>
                </h1>
                <p>Discover useful products for your everyday life.</p>
                <button
                  className="primary"
                  onClick={() =>
                    document
                      .getElementById("catalogue")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                >
                  Explore products
                </button>
              </div>
              <div className="hero-art">🛍️</div>
            </section>
            <section id="catalogue">
              <div className="section-head">
                <div>
                  <span className="eyebrow">OUR COLLECTION</span>
                  <h2>Shop our products</h2>
                </div>
                <span className="muted">{products.length} products shown</span>
              </div>
              <div className="filters">
                <input
                  placeholder="Search products..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPg(1);
                  }}
                />
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPg(1);
                  }}
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="">Newest</option>
                  <option value="low">Price: low to high</option>
                  <option value="high">Price: high to low</option>
                </select>
              </div>
              <div className="grid">
                {products.map((p) => (
                  <article className="product card" key={p.id}>
                    <button
                      className="image-button"
                      onClick={() => openProduct(p)}
                    >
                      <img
                        src={
                          p.image_url ||
                          "https://placehold.co/600x450?text=ShopEasy"
                        }
                        onError={(e) =>
                          (e.currentTarget.src =
                            "https://placehold.co/600x450?text=ShopEasy")
                        }
                      />
                    </button>
                    <div className="product-info">
                      <small>{p.category_name || "ShopEasy"}</small>
                      <h3 onClick={() => openProduct(p)}>{p.name}</h3>
                      <div className="product-bottom">
                        <strong>{money(p.price)}</strong>
                        <button
                          className="primary small"
                          disabled={!p.stock}
                          onClick={() => add(p.id)}
                        >
                          {p.stock ? "Add +" : "Out of stock"}
                        </button>
                      </div>
                      <small className={p.stock < 5 ? "low" : ""}>
                        {p.stock
                          ? `${p.stock} in stock`
                          : "Currently unavailable"}
                      </small>
                    </div>
                  </article>
                ))}
              </div>
              {!products.length && (
                <p className="empty">No products found. Try another search.</p>
              )}
              <div className="pagination">
                <button
                  className="outline small"
                  disabled={pg <= 1}
                  onClick={() => setPg(pg - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {pg} of {pages}
                </span>
                <button
                  className="outline small"
                  disabled={pg >= pages}
                  onClick={() => setPg(pg + 1)}
                >
                  Next
                </button>
              </div>
            </section>
          </>
        )}
        {page === "detail" && selected && (
          <section className="detail card">
            <img
              src={selected.image_url}
              onError={(e) =>
                (e.currentTarget.src =
                  "https://placehold.co/600x450?text=ShopEasy")
              }
            />
            <div>
              <a onClick={() => setPage("shop")}>← Back to shop</a>
              <small className="eyebrow">{selected.category_name}</small>
              <h1>{selected.name}</h1>
              <h2>{money(selected.price)}</h2>
              <p>{selected.description}</p>
              <p className={selected.stock < 5 ? "low" : ""}>
                {selected.stock
                  ? `${selected.stock} available`
                  : "Out of stock"}
              </p>
              <button
                className="primary"
                disabled={!selected.stock}
                onClick={() => add(selected.id)}
              >
                Add to cart
              </button>
            </div>
          </section>
        )}
        {(page === "login" || page === "register") &&
          authForm(page === "register")}
        {page === "cart" && (
          <section>
            <div className="section-head">
              <h2>Your shopping cart</h2>
              <a onClick={() => setPage("shop")}>Continue shopping</a>
            </div>
            {!cart.items.length ? (
              <div className="empty card">
                Your cart is empty.{" "}
                <button className="primary" onClick={() => setPage("shop")}>
                  Start shopping
                </button>
              </div>
            ) : (
              <div className="cart-layout">
                <div className="card cart-items">
                  {cart.items.map((i) => (
                    <div className="cart-row" key={i.item_id}>
                      <img src={i.image_url} />
                      <div className="grow">
                        <b>{i.name}</b>
                        <small>
                          {money(i.price)} each · {i.stock} available
                        </small>
                        <button
                          className="link danger"
                          onClick={() => remove(i.item_id)}
                        >
                          Remove
                        </button>
                      </div>
                      <div className="qty">
                        <button
                          onClick={() => changeQty(i.item_id, i.quantity - 1)}
                          disabled={i.quantity <= 1}
                        >
                          −
                        </button>
                        <b>{i.quantity}</b>
                        <button
                          onClick={() => changeQty(i.item_id, i.quantity + 1)}
                          disabled={i.quantity >= i.stock}
                        >
                          +
                        </button>
                      </div>
                      <strong>{money(i.line_total)}</strong>
                    </div>
                  ))}
                </div>
                <aside className="card summary">
                  <h3>Order summary</h3>
                  <p>
                    Subtotal <b>{money(cart.total)}</b>
                  </p>
                  <p>
                    Shipping <b>Free</b>
                  </p>
                  <hr />
                  <h3>
                    Total <b>{money(cart.total)}</b>
                  </h3>
                  <button
                    className="primary full"
                    onClick={() => setPage("checkout")}
                  >
                    Proceed to checkout
                  </button>
                </aside>
              </div>
            )}
          </section>
        )}
        {page === "checkout" && (
          <section className="checkout">
            <form className="card" onSubmit={checkoutOrder}>
              <h2>Shipping details</h2>
              {[
                ["shipping_name", "Full name"],
                ["shipping_phone", "Phone number"],
                ["shipping_address", "Address"],
                ["shipping_city", "City"],
                ["shipping_pin", "6-digit PIN code"],
              ].map(([k, l]) => (
                <label key={k}>
                  {l}
                  <input
                    required
                    value={checkout[k]}
                    onChange={(e) =>
                      setCheckout({ ...checkout, [k]: e.target.value })
                    }
                    pattern={
                      k === "shipping_pin"
                        ? "[0-9]{6}"
                        : k === "shipping_phone"
                          ? "[+0-9 -]{10,15}"
                          : undefined
                    }
                  />
                </label>
              ))}
              <label>
                Payment method
                <input value="Cash on Delivery (COD)" disabled />
              </label>
              <button className="primary full">
                Place order · {money(cart.total)}
              </button>
            </form>
          </section>
        )}
        {page === "orders" && (
          <section>
            <h2>My orders</h2>
            {!orders.length ? (
              <p className="empty">No orders placed yet.</p>
            ) : (
              <div className="card table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Date</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td>#{o.id}</td>
                        <td>{new Date(o.created_at).toLocaleDateString()}</td>
                        <td>{money(o.total_amount)}</td>
                        <td>COD</td>
                        <td>
                          <span className="status">{o.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
        {page === "admin" && user?.role === "admin" && (
          <section>
            <div className="section-head">
              <div>
                <span className="eyebrow">STORE MANAGEMENT</span>
                <h2>Admin dashboard</h2>
              </div>
              <button className="outline small" onClick={loadAdmin}>
                Refresh
              </button>
            </div>
            {stats && (
              <div className="stats">
                {[
                  ["Products", stats.products],
                  ["Orders", stats.orders],
                  ["Customers", stats.customers],
                  ["Sales", money(stats.sales)],
                  ["Low stock", stats.lowStock],
                ].map(([k, v]) => (
                  <div className="card stat" key={k}>
                    <small>{k}</small>
                    <h2>{v}</h2>
                  </div>
                ))}
              </div>
            )}
            <div className="admin-grid">
              <form className="card admin-form" onSubmit={saveProduct}>
                <h3>{productForm.id ? "Edit product" : "Add product"}</h3>
                {[
                  ["name", "Product name"],
                  ["description", "Description"],
                  ["price", "Price"],
                  ["stock", "Stock"],
                  ["image_url", "Image URL"],
                ].map(([k, l]) => (
                  <label key={k}>
                    {l}
                    <input
                      required={k === "name" || k === "price" || k === "stock"}
                      type={k === "price" || k === "stock" ? "number" : "text"}
                      value={productForm[k]}
                      onChange={(e) =>
                        setProductForm({ ...productForm, [k]: e.target.value })
                      }
                    />
                  </label>
                ))}
                <label>
                  Category
                  <select
                    value={productForm.category_id}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        category_id: e.target.value,
                      })
                    }
                  >
                    <option value="">Choose category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="primary">Save product</button>
                {productForm.id && (
                  <button
                    type="button"
                    className="outline"
                    onClick={() =>
                      setProductForm({
                        id: "",
                        name: "",
                        description: "",
                        price: "",
                        stock: "",
                        category_id: "",
                        image_url: "",
                      })
                    }
                  >
                    Cancel edit
                  </button>
                )}
              </form>
              <div className="card admin-form">
                <h3>Manage categories</h3>
                <form className="inline-form" onSubmit={addCategory}>
                  <input
                    placeholder="New category"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    required
                  />
                  <button className="primary">Add</button>
                </form>
                {categories.map((c) => (
                  <div className="category-row" key={c.id}>
                    {c.name}
                    <button
                      className="link danger"
                      onClick={async () => {
                        if (confirm("Delete category?")) {
                          try {
                            await call("/categories/" + c.id, {
                              method: "DELETE",
                            });
                            setCategories(await call("/categories"));
                          } catch (e) {
                            notify(e.message);
                          }
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <h3>Manage products</h3>
            <div className="card table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td>{money(p.price)}</td>
                      <td className={p.stock < 5 ? "low" : ""}>{p.stock}</td>
                      <td>
                        <button
                          className="link"
                          onClick={() =>
                            setProductForm({
                              id: p.id,
                              name: p.name,
                              description: p.description,
                              price: p.price,
                              stock: p.stock,
                              category_id: p.category_id || "",
                              image_url: p.image_url || "",
                            })
                          }
                        >
                          Edit
                        </button>{" "}
                        <button
                          className="link danger"
                          onClick={() => deleteProduct(p.id)}
                        >
                          Deactivate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3>Manage orders</h3>
            <div className="card table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Total</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {adminOrders.map((o) => (
                    <tr key={o.id}>
                      <td>#{o.id}</td>
                      <td>{o.customer_name}</td>
                      <td>{money(o.total_amount)}</td>
                      <td>{new Date(o.created_at).toLocaleDateString()}</td>
                      <td>
                        <select
                          value={o.status}
                          onChange={(e) => status(o.id, e.target.value)}
                        >
                          <option>Placed</option>
                          <option>Shipped</option>
                          <option>Delivered</option>
                          <option>Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      <footer>
        <div className="wrap">
          <b>ShopEasy.</b>
          <span>Everyday shopping, made simple.</span>
          <small>© {new Date().getFullYear()} ShopEasy · Internship MVP</small>
        </div>
      </footer>
    </>
  );
}
export default App;
