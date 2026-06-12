const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const dotenv = require("dotenv");
const sequelize = require("./config/db");
const bodyParser = require("body-parser");
const path = require("path");
const authMiddleware = require("./middlewares/auth");
const http = require("http");

dotenv.config();

const app = express();
const server = http.createServer(app);

const { Server } = require("socket.io");

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

app.set("io", io);

// Import routes
const parentRoutes = require("./routes/parentRoutes");
const enfantRoutes = require("./routes/enfantRoutes");
const OffreRoutes = require("./routes/offreRoutes");
const messengerRoutes = require("./routes/messengerRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const adminRoutes = require("./routes/adminRoutes");
const chanceRoutes = require("./routes/chanceRoutes");
const giftRoutes = require("./routes/giftRoutes");
const taskRoutes = require("./routes/taskRoutes");
const paymentRoutes = require("./routes/paymentRoutes");

// Import controller for Stripe webhook only
const paymentController = require("./controllers/paymentController");

// Import all models from index.js
// Important: associations are initialized inside models/index.js
const { Admin, Chance, Messenger } = require("./models");

// Enhanced cors configuration
const allowedOrigins = [
  "http://localhost:5008",
  "http://localhost:3000",
  "http://192.168.1.170:5008",
  "http://10.184.65.181:5008",
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.log("Blocked by CORS:", origin);
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Accept",
      "stripe-signature",
    ],
    preflightContinue: false,
    optionsSuccessStatus: 204,
  })
);

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin",
    },
  })
);

/*
  IMPORTANT:
  Stripe webhook must be before express.json() and bodyParser.
*/
app.post(
  "/payments/webhook",
  express.raw({
    type: "application/json",
  }),
  paymentController.stripeWebhook
);

// Normal body parsers
app.use(
  express.json({
    limit: "50mb",
  })
);

app.use(
  bodyParser.json({
    limit: "50mb",
  })
);

app.use(
  bodyParser.urlencoded({
    limit: "50mb",
    extended: true,
  })
);

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Routes
app.use("/parents", parentRoutes);
app.use("/admin", adminRoutes);
app.use("/enfants", enfantRoutes);
app.use("/offre", OffreRoutes);
app.use("/chance", chanceRoutes);
app.use("/task", taskRoutes);
app.use("/gift", giftRoutes);
app.use("/payments", paymentRoutes);

app.use("/messengers", authMiddleware, messengerRoutes);
app.use("/notification", authMiddleware, notificationRoutes);

// Health check route
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Server is running",
  });
});

app.get("/", (req, res) => {
  res.send("API is running");
});

// Socket.io connection
io.on("connection", (socket) => {
  console.log("🟢 New client connected");

  socket.on("join", ({ userId, userType }) => {
    const roomName = `${userType}_${userId}`;
    console.log(`👤 User joined room: ${roomName}`);
    socket.join(roomName);
  });

  socket.on("sendMessage", async (data) => {
    const { sender_id, sender_type, receiver_id, receiver_type, message } =
      data;

    try {
      const newMessage = await Messenger.create({
        sender_id,
        sender_type,
        receiver_id,
        receiver_type,
        message,
      });

      io.to(`${sender_type}_${sender_id}`).emit("receiveMessage", newMessage);

      io.to(`${receiver_type}_${receiver_id}`).emit(
        "receiveMessage",
        newMessage
      );
    } catch (err) {
      console.error("Socket sendMessage error:", err.message);
    }
  });

  socket.on("disconnect", () => {
    console.log("🔴 Client disconnected");
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Error:", err);

  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({
      error: "Not allowed by CORS",
    });
  }

  return res.status(500).json({
    error: "Internal server error",
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Route not found",
  });
});

// Sync DB and start server
const startServer = async () => {
  try {
    console.log("🔄 Attempting to connect to database...");

    await sequelize.authenticate();

    console.log("✅ Database connection established successfully.");

    await sequelize.sync({
      alter: true,
    });

    console.log("✅ Database synced successfully.");

    const defaultAdminExists = await Admin.findOne({
      where: {
        email: "GrowSafeAdmin@LezartsDigital.com",
      },
    });

    if (!defaultAdminExists) {
      const bcrypt = require("bcrypt");

      const hashPassword = await bcrypt.hash("adminCrypt1239", 10);

      await Admin.create({
        nom: "admin",
        prenom: "system",
        email: "GrowSafeAdmin@LezartsDigital.com",
        telephone: "54545456",
        motpasse: hashPassword,
      });

      console.log("✅ Default admin created successfully.");
    } else {
      console.log("ℹ️ Default admin already exists.");
    }

    const defaultNbrJours = await Chance.findOne({
      where: {
        id: 1,
      },
    });

    if (!defaultNbrJours) {
      await Chance.create({
        nbrJours: 15,
      });

      console.log("✅ Default chance free created successfully.");
    } else {
      console.log("ℹ️ Default chance already exists.");
    }

    const PORT = process.env.PORT || 5008;

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📍 Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (error) {
    console.error("❌ Unable to start server:", error.message);
    process.exit(1);
  }
};

setTimeout(() => {
  startServer();
}, 2000);