const Task = require("../models/Task");
const Enfant = require("../models/Enfant");

// create task
exports.createTask = async (req, res) => {
  try {
    const { title, description, score, statusBar, idenf } = req.body;

    const task = await Task.create({
      title,
      description,
      score,
      statusBar: statusBar || "pending",
      idenf,
    });

    return res.status(201).json(task);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "erreur serveur" });
  }
};

// get all tasks
exports.getAllTask = async (req, res) => {
  try {
    const tasks = await Task.findAll();
    return res.status(200).json(tasks);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "erreur serveur" });
  }
};

// get task by id
exports.getTaskById = async (req, res) => {
  try {
    const { id } = req.params;

    const task = await Task.findByPk(id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    return res.status(200).json(task);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "erreur serveur" });
  }
};

// update task
exports.updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, score, statusBar, idenf } = req.body;

    const task = await Task.findByPk(id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    await task.update({
      title: typeof title !== "undefined" ? title : task.title,
      description: typeof description !== "undefined" ? description : task.description,
      score: typeof score !== "undefined" ? score : task.score,
      statusBar: typeof statusBar !== "undefined" ? statusBar : task.statusBar,
      idenf: typeof idenf !== "undefined" ? idenf : task.idenf,
    });

    return res.status(200).json(task);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "erreur serveur" });
  }
};

// delete task
exports.deleteTask = async (req, res) => {
  try {
    const { id } = req.params;

    const task = await Task.findByPk(id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    await task.destroy();

    return res.status(200).json({ message: "Task deleted successfully" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "erreur serveur" });
  }
};

// get tasks by child idenf
exports.getTaskByIdChild = async (req, res) => {
  try {
    const { idenf } = req.params;

    const tasks = await Task.findAll({
      where: { idenf },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json(tasks);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "erreur serveur" });
  }
};

// update task status by task id + sync child score in DB
exports.updateTaskStatusByTaskId = async (req, res) => {
  try {
    const { id } = req.params;
    const { statusBar } = req.body;

    if (!statusBar || !["completed", "pending"].includes(statusBar)) {
      return res.status(400).json({
        message: "statusBar doit être 'completed' ou 'pending'",
      });
    }

    const task = await Task.findByPk(id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    await task.update({ statusBar });

    const childTasks = await Task.findAll({
      where: { idenf: task.idenf },
    });

    const totalScore = childTasks.reduce((sum, currentTask) => {
      const taskScore = Number(currentTask.score || 0);
      return currentTask.statusBar === "completed" ? sum + taskScore : sum;
    }, 0);

    const enfant = await Enfant.findByPk(task.idenf);

    if (enfant) {
      await enfant.update({ score: totalScore });
    }

    const updatedTask = await Task.findByPk(id);

    return res.status(200).json({
      message: "Task status updated successfully",
      data: updatedTask,
      totalScore,
      idenf: task.idenf,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "erreur serveur" });
  }
};