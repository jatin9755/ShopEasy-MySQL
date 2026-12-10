import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import pool from './db.js';

dotenv.config();
try{
 const admin=await bcrypt.hash('Admin@123',10),customer=await bcrypt.hash('Customer@123',10);
 await pool.query(`INSERT INTO users(name,email,password_hash,role) VALUES
 ('ShopEasy Admin','admin@shopeasy.com',?,'admin'),('Demo Customer','customer@shopeasy.com',?,'customer')
 ON DUPLICATE KEY UPDATE name=VALUES(name)`,[admin,customer]);
 const cats=['Electronics','Fashion','Home & Living'];
 for(const c of cats)await pool.query('INSERT IGNORE INTO categories(name) VALUES(?)',[c]);
 const [cr]=await pool.query('SELECT id,name FROM categories');
 const samples=[
 ['Wireless Headphones','Comfortable Bluetooth headphones with rich sound.',2499,18,'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700','Electronics'],
 ['Smart Watch','Fitness tracking and notifications on your wrist.',3299,12,'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=700','Electronics'],
 ['Running Shoes','Lightweight everyday running shoes.',1899,25,'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=700','Fashion'],
 ['Backpack','Durable backpack for work and travel.',1299,14,'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=700','Fashion'],
 ['Desk Lamp','Minimal LED desk lamp for your workspace.',899,4,'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=700','Home & Living'],
 ['Coffee Maker','Simple coffee maker for your morning routine.',2799,9,'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=700','Home & Living'],
 ['Bluetooth Speaker','Portable speaker with clear sound.',1599,20,'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=700','Electronics'],
 ['Sunglasses','Classic frame sunglasses.',799,16,'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=700','Fashion'],
 ['Cushion Set','Soft decorative cushions for your sofa.',699,30,'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=700','Home & Living'],
 ['USB-C Hub','Multi-port USB-C hub for laptops.',1199,11,'https://images.unsplash.com/photo-1625842268584-8f3296236761?w=700','Electronics'],
 ['Hoodie','Comfortable casual cotton hoodie.',1499,13,'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=700','Fashion'],
 ['Water Bottle','Reusable stainless steel bottle.',499,40,'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=700','Home & Living'],
 ['Keyboard','Compact keyboard for daily work.',999,7,'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=700','Electronics'],
 ['Wallet','Slim everyday wallet.',599,22,'https://images.unsplash.com/photo-1627123424574-724758594e93?w=700','Fashion'],
 ['Wall Clock','Modern minimalist wall clock.',1099,5,'https://images.unsplash.com/photo-1563861826100-9cb868f7f7a9?w=700','Home & Living']
 ];
 for(const p of samples){const c=cr.find(x=>x.name===p[5]);await pool.query('INSERT INTO products(name,description,price,stock,image_url,category_id) SELECT ?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM products WHERE name=?)',[p[0],p[1],p[2],p[3],p[4],c.id,p[0]])}
 console.log('Seed complete');process.exit(0);
}catch(e){console.error(e);process.exit(1)}
