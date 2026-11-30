import cors from "cors"
import dotenv from "dotenv"
import express from "express"
import mongoose from "mongoose"
import morgan from "morgan"

import routes from "./routes/index.js"

dotenv.config();

const app = express();
app.use(cors({
    origin: process.env.FRONTEND_URL,
    methods:["GET", "POST", "DELETE", "PUT", "PATCH"],
    allowedHeaders:["Content-Type", "Authorization"],
})
);
app.use(morgan("dev"));

//db connection
mongoose
.connect(process.env.MONGODB_URI)
.then(()=> console.log("Mongo DB Connected Successfully")).catch((err)=> console.log("Failed to connect to MongoDB", err));


// Raised limit so base64-encoded resource file uploads fit (files capped ~10MB
// server-side; base64 inflates ~33%, still under Mongo's 16MB document limit).
app.use(express.json({ limit: "25mb" }));

const PORT = process.env.PORT || 5000

app.get("/", async(req,res)=> {
    res.status(200).json({
        message: "Welcome to ProjectStuff API",
    });
});

// http:localhost:500/api-v1/
app.use("/api-v1", routes);

// error middleware//
app.use((err, req, res, next)=> {
    console.log(err.stack);
    res.status(500).json({message: "Internal Server Error"});
});

// not found middleware
app.use((req, res)=> {
    res.status(404).json ({
        message:"Not Found"
    });
});

app.listen(PORT,()=> {
    console.log(`Server running on port ${PORT}`);
});