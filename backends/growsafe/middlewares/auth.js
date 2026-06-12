const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {
    // Skip authentification for these public routes
    const publicRoutes = [
        { path: "/parent", method: "POST" },
        { path: "/parent/login", method: "POST" },
        { path: "/parent/forget-password", method: "POST" },
        { path: "/parent/reset-password", method: "POST" },
        { path: "/parent/verifyResetCode", method: "POST" },
        { path: "/parent/LoginGoogle", method: "POST" },
        { path: "/enfant", method: "POST" },
        { path: "/enfant/login", method: "POST" }
    ];

    const isPublicRoute = publicRoutes.some(route => 
        req.path === route.path && req.method === route.method // FIXED: routh -> route
    );
    
    if (isPublicRoute) {
        return next();
    }

    const authHeader = req.headers.authorization; // FIXED: removed duplicate assignment
    if (!authHeader || !authHeader.startsWith("Bearer")) {
        return res.status(401).json({ message: "Unauthorized: No token provided" });
    }

    const token = authHeader.split(" ")[1]; // FIXED: space instead of empty string

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || "supersecretkey");
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ message: "Unauthorized: Invalid token" });
    }
};

module.exports = authMiddleware;