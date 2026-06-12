const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Offre = sequelize.define(
  "Offre",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    titre: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    sousTitre: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    nbrEnfant: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    attributs: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },
    prix: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    devise: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "eur",
    },
    duree: {
      type: DataTypes.ENUM("1 mois", "6 mois", "1 an"),
      allowNull: false,
      defaultValue: "1 mois",
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = Offre;