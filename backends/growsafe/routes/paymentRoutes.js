const express = require("express");
const router = express.Router();

const paymentController = require("../controllers/paymentController");

router.post(
  "/create-checkout-session",
  paymentController.createCheckoutSession
);

router.post(
  "/create-payment-sheet-subscription",
  paymentController.createPaymentSheetSubscription
);
router.post(
  "/confirm-payment-sheet-subscription",
  paymentController.confirmPaymentSheetSubscription
);

router.post("/change-offre", paymentController.changeOffre);

router.patch(
  "/parent/:parentId/cancel-subscription",
  paymentController.cancelSubscription
);

router.delete(
  "/parent/:parentId/cancel-subscription-now",
  paymentController.cancelSubscriptionNow
);

router.get("/parent/:parentId", paymentController.getParentPayments);

router.get(
  "/parent/:parentId/active-offre",
  paymentController.getActiveParentOffre
);

router.get(
  "/parent/:parentId/latest-offre",
  paymentController.getLatestParentOffre
);
router.get(
  "/parent/:parentId/all-data",
  paymentController.getParentSubscriptionAllData
);
router.get(
  "/all-users/all-data",
  paymentController.getAllUsersSubscriptionData
);

module.exports = router;