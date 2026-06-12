const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Payment = sequelize.define(
  "Payment",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    parentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    offreId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    userName: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    userLastName: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    userEmail: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    offreTitle: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    nbrEnfant: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    amount: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },

    currency: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "eur",
    },

    status: {
      type: DataTypes.ENUM("pending", "paid", "failed", "cancelled"),
      allowNull: false,
      defaultValue: "pending",
    },

    stripeSessionId: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },

    stripeSubscriptionId: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    stripeInvoiceId: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    stripePaymentIntentId: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    paidAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = Payment;