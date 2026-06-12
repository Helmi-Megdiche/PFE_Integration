const Messenger = require("../models/Messenger");
const { Op } = require("sequelize");

// Send Message (Parent to Enfant or Enfant to Parent)
exports.sendMessage = async (req, res) => {
  try {
    const { sender_id, sender_type, receiver_id, receiver_type, message } = req.body;

    if (!sender_id || !receiver_id || !message || !sender_type || !receiver_type) {
      return res.status(400).json({ error: "sender_id, sender_type, receiver_id, receiver_type and message are required" });
    }

    const newMessage = await Messenger.create({
      sender_id,
      sender_type,
      receiver_id,
      receiver_type,
      message
    });

    const io = req.app.get("io");

    io.to(`${receiver_type}_${receiver_id}`).emit("receiveMessage", newMessage);
    io.to(`${sender_type}_${sender_id}`).emit("receiveMessage", newMessage);

    res.status(201).json(newMessage);
  } catch (err) {
    console.log(err, "err from send message");
    res.status(500).json({ error: err.message });
  }
};

exports.getMessages = async (req, res) => {
  try {
    const { id, type } = req.params;

    const messages = await Messenger.findAll({
      where: {
        [Op.or]: [
          { sender_id: id, sender_type: type },
          { receiver_id: id, receiver_type: type }
        ]
      },
      order: [["message_time", "ASC"]]
    });

    res.status(200).json(messages);
  } catch (err) {
    console.log(err, "err from getMessages");
    res.status(500).json({ error: err.message });
  }
};

// Get all messages between a specific parent and kid
exports.parentGetMessages = async (req, res) => {
  try {
    const { idp, idenf } = req.params;

    const messages = await Messenger.findAll({
      where: {
        [Op.or]: [
          {
            sender_id: idp,
            sender_type: "parent",
            receiver_id: idenf,
            receiver_type: "child"
          },
          {
            sender_id: idenf,
            sender_type: "child",
            receiver_id: idp,
            receiver_type: "parent"
          }
        ]
      },
      order: [["message_time", "ASC"]]
    });

    res.status(200).json(messages);
  } catch (err) {
    console.log(err, "err from parentGetMessages");
    res.status(500).json({ error: err.message });
  }
};

// Delete a Message
exports.deleteMessage = async (req, res) => {
  try {
    const { idmess } = req.params;
    const message = await Messenger.findByPk(idmess);

    if (!message) {
      return res.status(404).json({ error: "Message non trouvé" });
    }

    await message.destroy();
    res.json({ message: "Message supprimé avec succès" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};