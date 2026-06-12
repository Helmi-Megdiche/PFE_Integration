const Parent = require("./Parent");
const Enfant = require("./Enfant");
const Offre = require("./Offre");
const Payment = require("./Payment");
const ParentOffre = require("./ParentOffre");
const Messenger = require("./Messenger");
const Notification = require("./Notification");
const Admin = require("./Admin");
const Chance = require("./Chance");
const Gift = require("./Gift");
const Task = require("./Task");

/*
  Associations are defined here only.
  Do not repeat these relations in server.js.
*/

// Parent / Enfant
if (!Parent.associations.enfants) {
  Parent.hasMany(Enfant, {
    foreignKey: "idp",
    as: "enfants",
    onDelete: "CASCADE",
  });
}

if (!Enfant.associations.parent) {
  Enfant.belongsTo(Parent, {
    foreignKey: "idp",
    as: "parent",
  });
}

// Parent / Payment
if (!Parent.associations.payments) {
  Parent.hasMany(Payment, {
    foreignKey: "parentId",
    as: "payments",
  });
}

if (!Payment.associations.parent) {
  Payment.belongsTo(Parent, {
    foreignKey: "parentId",
    as: "parent",
  });
}

// Offre / Payment
if (!Offre.associations.payments) {
  Offre.hasMany(Payment, {
    foreignKey: "offreId",
    as: "payments",
  });
}

if (!Payment.associations.offre) {
  Payment.belongsTo(Offre, {
    foreignKey: "offreId",
    as: "offre",
  });
}

// Parent / ParentOffre
if (!Parent.associations.subscriptions) {
  Parent.hasMany(ParentOffre, {
    foreignKey: "parentId",
    as: "subscriptions",
  });
}

if (!ParentOffre.associations.parent) {
  ParentOffre.belongsTo(Parent, {
    foreignKey: "parentId",
    as: "parent",
  });
}

// Offre / ParentOffre
if (!Offre.associations.parentSubscriptions) {
  Offre.hasMany(ParentOffre, {
    foreignKey: "offreId",
    as: "parentSubscriptions",
  });
}

if (!ParentOffre.associations.offre) {
  ParentOffre.belongsTo(Offre, {
    foreignKey: "offreId",
    as: "offre",
  });
}

// Payment / ParentOffre
if (!Payment.associations.subscription) {
  Payment.hasOne(ParentOffre, {
    foreignKey: "paymentId",
    as: "subscription",
  });
}

if (!ParentOffre.associations.payment) {
  ParentOffre.belongsTo(Payment, {
    foreignKey: "paymentId",
    as: "payment",
  });
}

module.exports = {
  Parent,
  Enfant,
  Offre,
  Payment,
  ParentOffre,
  Messenger,
  Notification,
  Admin,
  Chance,
  Gift,
  Task,
};