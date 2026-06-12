const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const ParentOffre = sequelize.define(
  "ParentOffre",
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

    paymentId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    stripeSubscriptionId: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },

    nbrEnfantMax: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    startDate: {
      type: DataTypes.DATE,
      allowNull: false,
    },

    endDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM("active", "expired", "cancelled", "incomplete"),
      allowNull: false,
      defaultValue: "incomplete",
    },

    cancelAtPeriodEnd: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = ParentOffre;