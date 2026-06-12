const { DataTypes, Sequelize } = require("sequelize");
const sequelize = require("../config/db");
const Parent = require("./Parent");
const Enfant = require("./Enfant");

const Messenger = sequelize.define("Messenger", {
  idmess: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  sender_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  sender_type: {
    type: DataTypes.ENUM("parent", "child"),
    allowNull: false,
  },
  receiver_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  receiver_type: {
    type: DataTypes.ENUM("parent", "child"),
    allowNull: false,
  },
  message: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  message_time: {
    type: DataTypes.DATE,
    defaultValue: Sequelize.NOW,
  }
}, {
  tableName: "messenger",
  timestamps: false
});

Parent.hasMany(Messenger, { foreignKey: "sender_id", as: "parentSentMessages", constraints: false });
Enfant.hasMany(Messenger, { foreignKey: "sender_id", as: "childSentMessages", constraints: false });

module.exports = Messenger;