export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      amount,
      currency = "INR",
      customerId,
      customerName,
      customerEmail,
      customerPhone,
      orderNote
    } = req.body || {};

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }

    const isProd = process.env.CASHFREE_ENV === "production";
    const baseUrl = isProd
      ? "https://api.cashfree.com/pg/orders"
      : "https://sandbox.cashfree.com/pg/orders";

    const orderId = `rc_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    const response = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": "2023-08-01",
        "x-client-id": process.env.CASHFREE_APP_ID,
        "x-client-secret": process.env.CASHFREE_SECRET_KEY
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: Number(numAmount.toFixed(2)),
        order_currency: currency === "USD" ? "USD" : "INR",
        customer_details: {
          customer_id: String(customerId || "guest_user").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 45) || "guest_user",
          customer_name: customerName || "Red Chilli Member",
          customer_email: customerEmail || "member@redchilli.app",
          customer_phone: String(customerPhone || "9999999999").replace(/\D/g, "").slice(-10) || "9999999999"
        },
        order_note: orderNote || "Red Chilli Purchase"
      })
    });

    const data = await response.json();

    if (!response.ok || !data.payment_session_id) {
      return res.status(response.status || 500).json({
        error: data.message || "Cashfree order creation failed",
        details: data
      });
    }

    return res.status(200).json({
      order_id: data.order_id,
      payment_session_id: data.payment_session_id,
      mode: isProd ? "production" : "sandbox"
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error" });
  }
}
