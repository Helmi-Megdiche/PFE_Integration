const express = require("express");
const {
  createTask,
  getAllTask,
  getTaskById,
  updateTask,
  deleteTask,
  getTaskByIdChild,
  updateTaskStatusByTaskId,
} = require("../controllers/TaskControllers");

const router = express.Router();

// public / normal routes
router.post("/", createTask);
router.get("/", getAllTask);

// child tasks
router.get("/child/:idenf", getTaskByIdChild);

// update task status by task id
router.put("/status/:id", updateTaskStatusByTaskId);

// classic CRUD by task id
router.get("/:id", getTaskById);
router.put("/:id", updateTask);
router.delete("/:id", deleteTask);

module.exports = router;