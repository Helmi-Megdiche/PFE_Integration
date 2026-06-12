const {DataTypes}=require("sequelize");
const sequelize=require("../config/db");

const Gift = sequelize.define("Gift",{
    id:{
        type:DataTypes.INTEGER,
        autoIncrement:true,
        primaryKey:true,
    },
    name:{
        type:DataTypes.STRING,
        allowNull:false,
    },
    score:{
        type:DataTypes.INTEGER,
        allowNull:false,
    },
    statusBar: {
    type: DataTypes.ENUM("completed", "pending"),
    allowNull: false,
    defaultValue: "pending",
   },
   idenf: {
    type: DataTypes.INTEGER,
    allowNull: false,
  }
}, {
  timestamps: true,
})
module.exports=Gift;