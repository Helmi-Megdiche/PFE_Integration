const {DataTypes}=require("sequelize");
const sequelize =require("../config/db");

const Chance = sequelize.define("Chance",{
    id:{
        type:DataTypes.INTEGER,
        autoIncrement:true,
        primaryKey:true,
    },
    nbrJours:{
        type:DataTypes.INTEGER,
        allowNull:false,
    }
},{
    timestamps:true,
});

module.exports= Chance;