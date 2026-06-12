const Stripe = require("stripe");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const { Parent, Offre, Payment, ParentOffre } = require("../models");

function getRecurringInterval(duree) {
  if (duree === "1 mois") {
    return {
      interval: "month",
      interval_count: 1,
    };
  }

  if (duree === "6 mois") {
    return {
      interval: "month",
      interval_count: 6,
    };
  }

  if (duree === "1 an") {
    return {
      interval: "year",
      interval_count: 1,
    };
  }

  return {
    interval: "month",
    interval_count: 1,
  };
}

function getDateFromUnix(unixDate) {
  if (!unixDate) return null;
  return new Date(unixDate * 1000);
}

function getSubscriptionPeriod(subscription, invoice = null) {
  if (!subscription) {
    return {
      startDate: null,
      endDate: null,
    };
  }

  const items = Array.isArray(subscription.items?.data)
    ? subscription.items.data
    : [];

  const itemStarts = items
    .map((item) => item.current_period_start)
    .filter(Boolean);

  const itemEnds = items
    .map((item) => item.current_period_end)
    .filter(Boolean);

  const invoiceLine = Array.isArray(invoice?.lines?.data)
    ? invoice.lines.data[0]
    : null;

  const invoicePeriodStart = invoiceLine?.period?.start || null;
  const invoicePeriodEnd = invoiceLine?.period?.end || null;

  const startUnix =
    subscription.current_period_start ||
    (itemStarts.length > 0 ? Math.max(...itemStarts) : null) ||
    invoicePeriodStart ||
    null;

  const endUnix =
    subscription.current_period_end ||
    (itemEnds.length > 0 ? Math.min(...itemEnds) : null) ||
    invoicePeriodEnd ||
    null;

  return {
    startDate: getDateFromUnix(startUnix),
    endDate: getDateFromUnix(endUnix),
  };
}

function getStripeSubscriptionIdFromInvoice(invoice) {
  if (!invoice) return null;

  if (typeof invoice.subscription === "string") {
    return invoice.subscription;
  }

  if (
    invoice.subscription &&
    typeof invoice.subscription === "object" &&
    invoice.subscription.id
  ) {
    return invoice.subscription.id;
  }

  if (
    invoice.parent &&
    invoice.parent.subscription_details &&
    typeof invoice.parent.subscription_details.subscription === "string"
  ) {
    return invoice.parent.subscription_details.subscription;
  }

  if (
    invoice.parent &&
    invoice.parent.subscription_details &&
    invoice.parent.subscription_details.subscription &&
    typeof invoice.parent.subscription_details.subscription === "object" &&
    invoice.parent.subscription_details.subscription.id
  ) {
    return invoice.parent.subscription_details.subscription.id;
  }

  return null;
}

function getPaymentIntentIdFromInvoice(invoice) {
  if (!invoice) return null;

  if (typeof invoice.payment_intent === "string") {
    return invoice.payment_intent;
  }

  if (
    invoice.payment_intent &&
    typeof invoice.payment_intent === "object" &&
    invoice.payment_intent.id
  ) {
    return invoice.payment_intent.id;
  }

  return null;
}

async function activateSubscriptionFromStripeSubscription({
  stripeSubscriptionId,
  invoice = null,
}) {
  if (!stripeSubscriptionId) {
    console.error(
      "activateSubscriptionFromStripeSubscription: missing subscription id"
    );

    return {
      success: false,
      reason: "MISSING_SUBSCRIPTION_ID",
    };
  }

  const subscription = await stripe.subscriptions.retrieve(
    stripeSubscriptionId
  );

  const paymentId =
    subscription.metadata?.paymentId ||
    invoice?.parent?.subscription_details?.metadata?.paymentId ||
    invoice?.metadata?.paymentId;

  const parentId =
    subscription.metadata?.parentId ||
    invoice?.parent?.subscription_details?.metadata?.parentId ||
    invoice?.metadata?.parentId;

  const offreId =
    subscription.metadata?.offreId ||
    invoice?.parent?.subscription_details?.metadata?.offreId ||
    invoice?.metadata?.offreId;

  if (!paymentId || !parentId || !offreId) {
    console.error("Missing subscription/payment metadata:", {
      stripeSubscriptionId,
      subscriptionMetadata: subscription.metadata,
      invoiceMetadata: invoice?.metadata || null,
      invoiceParentMetadata:
        invoice?.parent?.subscription_details?.metadata || null,
    });

    return {
      success: false,
      reason: "MISSING_METADATA",
    };
  }

  const payment = await Payment.findByPk(paymentId);

  if (!payment) {
    console.error("Payment not found:", paymentId);

    return {
      success: false,
      reason: "PAYMENT_NOT_FOUND",
    };
  }

  const offre = await Offre.findByPk(offreId);

  if (!offre) {
    console.error("Offre not found:", offreId);

    return {
      success: false,
      reason: "OFFRE_NOT_FOUND",
    };
  }

  const period = getSubscriptionPeriod(subscription, invoice);

  const startDate = period.startDate || new Date();
  const endDate = period.endDate || null;

  const invoiceId = invoice?.id || payment.stripeInvoiceId || null;

  const paymentIntentId =
    getPaymentIntentIdFromInvoice(invoice) ||
    payment.stripePaymentIntentId ||
    null;

  await payment.update({
    status: "paid",
    stripeSubscriptionId,
    stripeInvoiceId: invoiceId,
    stripePaymentIntentId: paymentIntentId,
    paidAt: payment.paidAt || new Date(),
    amount:
      invoice &&
      typeof invoice.amount_paid === "number" &&
      invoice.amount_paid > 0
        ? invoice.amount_paid / 100
        : payment.amount,
    currency: invoice?.currency || payment.currency,
  });

  const existingParentOffre = await ParentOffre.findOne({
    where: {
      stripeSubscriptionId,
    },
  });

  if (!existingParentOffre) {
    await ParentOffre.create({
      parentId,
      offreId,
      paymentId: payment.id,
      stripeSubscriptionId,
      nbrEnfantMax: offre.nbrEnfant,
      startDate,
      endDate,
      status: "active",
      cancelAtPeriodEnd: subscription.cancel_at_period_end || false,
    });
  } else {
    await existingParentOffre.update({
      status: "active",
      startDate: startDate || existingParentOffre.startDate,
      endDate: endDate || existingParentOffre.endDate,
      cancelAtPeriodEnd: subscription.cancel_at_period_end || false,
    });
  }

  console.log("PaymentSheet subscription activated:", {
    paymentId: payment.id,
    parentId,
    offreId,
    stripeSubscriptionId,
    invoiceId,
    startDate,
    endDate,
  });

  return {
    success: true,
    paymentId: payment.id,
    parentId,
    offreId,
    stripeSubscriptionId,
  };
}

exports.createCheckoutSession = async (req, res) => {
  try {
    const { parentId, offreId } = req.body;

    if (!parentId || !offreId) {
      return res.status(400).json({
        message: "parentId and offreId are required",
      });
    }

    const parent = await Parent.findByPk(parentId);

    if (!parent) {
      return res.status(404).json({
        message: "Parent not found",
      });
    }

    const offre = await Offre.findByPk(offreId);

    if (!offre) {
      return res.status(404).json({
        message: "Offre not found",
      });
    }

    if (!offre.isActive) {
      return res.status(400).json({
        message: "This offer is not active",
      });
    }

    const oldActiveSubscription = await ParentOffre.findOne({
      where: {
        parentId: parent.idp,
        status: "active",
      },
    });

    if (oldActiveSubscription) {
      return res.status(400).json({
        message:
          "Parent already has an active offer. Cancel current subscription before choosing a new offer.",
        activeSubscription: oldActiveSubscription,
      });
    }

    let stripeCustomerId = parent.stripeCustomerId;

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: parent.email,
        name: `${parent.nom || ""} ${parent.prenom || ""}`.trim(),
        phone: parent.phoneNumber || undefined,
        metadata: {
          parentId: String(parent.idp),
        },
      });

      stripeCustomerId = customer.id;

      await parent.update({
        stripeCustomerId,
      });
    }

    const payment = await Payment.create({
      parentId: parent.idp,
      offreId: offre.id,
      userName: parent.nom,
      userLastName: parent.prenom,
      userEmail: parent.email,
      offreTitle: offre.titre,
      nbrEnfant: offre.nbrEnfant,
      amount: offre.prix,
      currency: (offre.devise || "eur").toLowerCase(),
      status: "pending",
    });

    const recurring = getRecurringInterval(offre.duree);

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: stripeCustomerId,
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: (offre.devise || "eur").toLowerCase(),
            product_data: {
              name: offre.titre,
              description: offre.sousTitre || undefined,
            },
            unit_amount: Math.round(Number(offre.prix) * 100),
            recurring: {
              interval: recurring.interval,
              interval_count: recurring.interval_count,
            },
          },
          quantity: 1,
        },
      ],
      subscription_data: {
        metadata: {
          paymentId: String(payment.id),
          parentId: String(parent.idp),
          offreId: String(offre.id),
        },
      },
      metadata: {
        paymentId: String(payment.id),
        parentId: String(parent.idp),
        offreId: String(offre.id),
      },
      success_url: `${process.env.CLIENT_SUCCESS_URL}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: process.env.CLIENT_CANCEL_URL,
    });

    await payment.update({
      stripeSessionId: session.id,
    });

    return res.status(200).json({
      message: "Stripe subscription checkout session created successfully",
      paymentId: payment.id,
      checkoutUrl: session.url,
      sessionId: session.id,
    });
  } catch (error) {
    console.error("Create subscription checkout session error:", error);

    return res.status(500).json({
      message: "Failed to create subscription checkout session",
      error: error.message,
    });
  }
};

exports.stripeWebhook = async (req, res) => {
  const signature = req.headers["stripe-signature"];

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error("Webhook signature verification failed:", error.message);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;

      const paymentId = session.metadata?.paymentId;
      const parentId = session.metadata?.parentId;
      const offreId = session.metadata?.offreId;
      const stripeSubscriptionId = session.subscription;

      if (!paymentId || !parentId || !offreId || !stripeSubscriptionId) {
        console.error("Missing checkout session metadata:", {
          paymentId,
          parentId,
          offreId,
          stripeSubscriptionId,
          sessionId: session.id,
        });

        return res.status(200).json({
          received: true,
          warning: "Missing checkout session metadata",
        });
      }

      const payment = await Payment.findByPk(paymentId);

      if (!payment) {
        console.error("Payment not found:", paymentId);
        return res.status(200).json({
          received: true,
          warning: "Payment not found",
        });
      }

      const offre = await Offre.findByPk(offreId);

      if (!offre) {
        console.error("Offre not found:", offreId);
        return res.status(200).json({
          received: true,
          warning: "Offre not found",
        });
      }

      const subscription = await stripe.subscriptions.retrieve(
        stripeSubscriptionId
      );

      await payment.update({
        status: "paid",
        stripeSubscriptionId,
        paidAt: payment.paidAt || new Date(),
      });

      const period = getSubscriptionPeriod(subscription);

      const startDate = period.startDate || new Date();
      const endDate = period.endDate || null;

      const existingParentOffre = await ParentOffre.findOne({
        where: {
          stripeSubscriptionId,
        },
      });

      if (!existingParentOffre) {
        await ParentOffre.create({
          parentId,
          offreId,
          paymentId: payment.id,
          stripeSubscriptionId,
          nbrEnfantMax: offre.nbrEnfant,
          startDate,
          endDate,
          status: "active",
          cancelAtPeriodEnd: subscription.cancel_at_period_end || false,
        });
      } else {
        await existingParentOffre.update({
          status: "active",
          startDate: startDate || existingParentOffre.startDate,
          endDate: endDate || existingParentOffre.endDate,
          cancelAtPeriodEnd: subscription.cancel_at_period_end || false,
        });
      }

      console.log("Checkout subscription created and offer activated:", {
        paymentId: payment.id,
        stripeSubscriptionId,
        startDate,
        endDate,
      });
    }

    if (
      event.type === "invoice.paid" ||
      event.type === "invoice.payment_succeeded"
    ) {
      const invoice = event.data.object;

      const stripeSubscriptionId = getStripeSubscriptionIdFromInvoice(invoice);

      if (!stripeSubscriptionId) {
        console.error("No subscription id found on invoice:", {
          invoiceId: invoice.id,
          invoiceStatus: invoice.status,
          parent: invoice.parent || null,
          subscription: invoice.subscription || null,
        });

        return res.status(200).json({
          received: true,
          warning: "No subscription id found on invoice",
        });
      }

      const result = await activateSubscriptionFromStripeSubscription({
        stripeSubscriptionId,
        invoice,
      });

      if (!result.success) {
        return res.status(200).json({
          received: true,
          warning: result.reason,
        });
      }
    }

    if (event.type === "invoice.payment_failed") {
      const invoice = event.data.object;
      const stripeSubscriptionId = getStripeSubscriptionIdFromInvoice(invoice);

      if (stripeSubscriptionId) {
        const parentOffre = await ParentOffre.findOne({
          where: {
            stripeSubscriptionId,
          },
        });

        if (parentOffre) {
          await parentOffre.update({
            status: "incomplete",
          });
        }

        console.log("Recurring payment failed:", stripeSubscriptionId);
      }
    }

    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object;

      const parentOffre = await ParentOffre.findOne({
        where: {
          stripeSubscriptionId: subscription.id,
        },
      });

      if (parentOffre) {
        await parentOffre.update({
          status: "cancelled",
          endDate: new Date(),
          cancelAtPeriodEnd: false,
        });
      }

      console.log("Subscription cancelled:", subscription.id);
    }

    if (event.type === "customer.subscription.updated") {
      const subscription = event.data.object;

      const parentOffre = await ParentOffre.findOne({
        where: {
          stripeSubscriptionId: subscription.id,
        },
      });

      if (parentOffre) {
        let status = parentOffre.status;

        if (subscription.status === "active") {
          status = "active";
        }

        if (
          subscription.status === "canceled" ||
          subscription.status === "unpaid"
        ) {
          status = "cancelled";
        }

        if (
          subscription.status === "incomplete" ||
          subscription.status === "past_due"
        ) {
          status = "incomplete";
        }

        const period = getSubscriptionPeriod(subscription);

        await parentOffre.update({
          status,
          startDate: period.startDate || parentOffre.startDate,
          endDate: period.endDate || parentOffre.endDate,
          cancelAtPeriodEnd: subscription.cancel_at_period_end || false,
        });
      }

      console.log("Subscription updated:", subscription.id);
    }

    return res.status(200).json({
      received: true,
    });
  } catch (error) {
    console.error("Webhook handler error:", error);

    return res.status(500).json({
      message: "Webhook handler failed",
      error: error.message,
    });
  }
};

exports.cancelSubscription = async (req, res) => {
  try {
    const { parentId } = req.params;

    const parentOffre = await ParentOffre.findOne({
      where: {
        parentId,
        status: "active",
      },
      order: [["createdAt", "DESC"]],
    });

    if (!parentOffre) {
      return res.status(404).json({
        message: "No active subscription found for this parent",
      });
    }

    if (!parentOffre.stripeSubscriptionId) {
      return res.status(400).json({
        message: "This subscription has no Stripe subscription id",
      });
    }

    const subscription = await stripe.subscriptions.update(
      parentOffre.stripeSubscriptionId,
      {
        cancel_at_period_end: true,
      }
    );

    const period = getSubscriptionPeriod(subscription);

    await parentOffre.update({
      cancelAtPeriodEnd: true,
      endDate: period.endDate || parentOffre.endDate,
    });

    return res.status(200).json({
      message:
        "Subscription cancellation scheduled. Parent can use the offer until the end of the current period.",
      subscriptionId: subscription.id,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      endDate: period.endDate || parentOffre.endDate,
    });
  } catch (error) {
    console.error("Cancel subscription error:", error);

    return res.status(500).json({
      message: "Failed to cancel subscription",
      error: error.message,
    });
  }
};

exports.cancelSubscriptionNow = async (req, res) => {
  try {
    const { parentId } = req.params;

    const parentOffre = await ParentOffre.findOne({
      where: {
        parentId,
        status: "active",
      },
      order: [["createdAt", "DESC"]],
    });

    if (!parentOffre) {
      return res.status(404).json({
        message: "No active subscription found for this parent",
      });
    }

    if (!parentOffre.stripeSubscriptionId) {
      return res.status(400).json({
        message: "This subscription has no Stripe subscription id",
      });
    }

    const subscription = await stripe.subscriptions.cancel(
      parentOffre.stripeSubscriptionId
    );

    await parentOffre.update({
      status: "cancelled",
      endDate: new Date(),
      cancelAtPeriodEnd: false,
    });

    return res.status(200).json({
      message: "Subscription cancelled immediately",
      subscriptionId: subscription.id,
    });
  } catch (error) {
    console.error("Cancel subscription now error:", error);

    return res.status(500).json({
      message: "Failed to cancel subscription immediately",
      error: error.message,
    });
  }
};

exports.changeOffre = async (req, res) => {
  try {
    const { parentId, newOffreId } = req.body;

    if (!parentId || !newOffreId) {
      return res.status(400).json({
        message: "parentId and newOffreId are required",
      });
    }

    const activeSubscription = await ParentOffre.findOne({
      where: {
        parentId,
        status: "active",
      },
      order: [["createdAt", "DESC"]],
    });

    if (activeSubscription && activeSubscription.stripeSubscriptionId) {
      await stripe.subscriptions.cancel(activeSubscription.stripeSubscriptionId);

      await activeSubscription.update({
        status: "cancelled",
        endDate: new Date(),
        cancelAtPeriodEnd: false,
      });
    }

    req.body.offreId = newOffreId;

    return exports.createCheckoutSession(req, res);
  } catch (error) {
    console.error("Change offer error:", error);

    return res.status(500).json({
      message: "Failed to change offer",
      error: error.message,
    });
  }
};

exports.getParentPayments = async (req, res) => {
  try {
    const { parentId } = req.params;

    const payments = await Payment.findAll({
      where: {
        parentId,
      },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json(payments);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to get payments",
      error: error.message,
    });
  }
};

exports.getActiveParentOffre = async (req, res) => {
  try {
    const { parentId } = req.params;

    const activeSubscription = await ParentOffre.findOne({
      where: {
        parentId,
        status: "active",
      },
      include: [
        {
          model: Offre,
          as: "offre",
        },
        {
          model: Payment,
          as: "payment",
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    if (!activeSubscription) {
      return res.status(404).json({
        message: "No active offer found for this parent",
      });
    }

    if (
      activeSubscription.stripeSubscriptionId &&
      (!activeSubscription.endDate || !activeSubscription.startDate)
    ) {
      try {
        const stripeSubscription = await stripe.subscriptions.retrieve(
          activeSubscription.stripeSubscriptionId
        );

        const period = getSubscriptionPeriod(stripeSubscription);

        if (period.startDate || period.endDate) {
          await activeSubscription.update({
            startDate: period.startDate || activeSubscription.startDate,
            endDate: period.endDate || activeSubscription.endDate,
            cancelAtPeriodEnd:
              stripeSubscription.cancel_at_period_end ||
              activeSubscription.cancelAtPeriodEnd ||
              false,
          });

          await activeSubscription.reload({
            include: [
              {
                model: Offre,
                as: "offre",
              },
              {
                model: Payment,
                as: "payment",
              },
            ],
          });
        }
      } catch (stripeError) {
        console.error(
          "Failed to sync active subscription dates:",
          stripeError.message
        );
      }
    }

    return res.status(200).json(activeSubscription);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to get active offer",
      error: error.message,
    });
  }
};

exports.getLatestParentOffre = async (req, res) => {
  try {
    const { parentId } = req.params;

    const latestSubscription = await ParentOffre.findOne({
      where: {
        parentId,
      },
      include: [
        {
          model: Offre,
          as: "offre",
        },
        {
          model: Payment,
          as: "payment",
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    if (!latestSubscription) {
      return res.status(404).json({
        message: "No subscription found for this parent",
      });
    }

    if (
      latestSubscription.stripeSubscriptionId &&
      (!latestSubscription.endDate || !latestSubscription.startDate)
    ) {
      try {
        const stripeSubscription = await stripe.subscriptions.retrieve(
          latestSubscription.stripeSubscriptionId
        );

        const period = getSubscriptionPeriod(stripeSubscription);

        if (period.startDate || period.endDate) {
          await latestSubscription.update({
            startDate: period.startDate || latestSubscription.startDate,
            endDate: period.endDate || latestSubscription.endDate,
            cancelAtPeriodEnd:
              stripeSubscription.cancel_at_period_end ||
              latestSubscription.cancelAtPeriodEnd ||
              false,
          });

          await latestSubscription.reload({
            include: [
              {
                model: Offre,
                as: "offre",
              },
              {
                model: Payment,
                as: "payment",
              },
            ],
          });
        }
      } catch (stripeError) {
        console.error(
          "Failed to sync latest subscription dates:",
          stripeError.message
        );
      }
    }

    return res.status(200).json(latestSubscription);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to get latest offer",
      error: error.message,
    });
  }
};


exports.getParentSubscriptionAllData = async (req, res) => {
  try {
    const { parentId } = req.params;

    const payments = await Payment.findAll({
      where: {
        parentId,
      },
      order: [["createdAt", "DESC"]],
    });

    const activeSubscription = await ParentOffre.findOne({
      where: {
        parentId,
        status: "active",
      },
      include: [
        {
          model: Offre,
          as: "offre",
        },
        {
          model: Payment,
          as: "payment",
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    const latestSubscription = await ParentOffre.findOne({
      where: {
        parentId,
      },
      include: [
        {
          model: Offre,
          as: "offre",
        },
        {
          model: Payment,
          as: "payment",
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      activeSubscription: activeSubscription || null,
      latestSubscription: latestSubscription || null,
      payments,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to get parent subscription all data",
      error: error.message,
    });
  }
};

exports.getAllUsersSubscriptionData = async (req, res) => {
  try {
    const allSubscriptions = await ParentOffre.findAll({
      include: [
        {
          model: Parent,
          as: "parent",
          attributes: {
            exclude: ["motpasse", "resetPassworcode", "resetPasswordExpires"],
          },
        },
        {
          model: Offre,
          as: "offre",
        },
        {
          model: Payment,
          as: "payment",
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    const allPayments = await Payment.findAll({
      include: [
        {
          model: Parent,
          as: "parent",
          attributes: {
            exclude: ["motpasse", "resetPassworcode", "resetPasswordExpires"],
          },
        },
        {
          model: Offre,
          as: "offre",
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      totalSubscriptions: allSubscriptions.length,
      totalPayments: allPayments.length,
      subscriptions: allSubscriptions,
      payments: allPayments,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to get all users subscription data",
      error: error.message,
    });
  }
};

exports.createPaymentSheetSubscription = async (req, res) => {
  try {
    const { parentId, offreId } = req.body;

    if (!parentId || !offreId) {
      return res.status(400).json({
        message: "parentId and offreId are required",
      });
    }

    const parent = await Parent.findByPk(parentId);

    if (!parent) {
      return res.status(404).json({
        message: "Parent not found",
      });
    }

    const offre = await Offre.findByPk(offreId);

    if (!offre) {
      return res.status(404).json({
        message: "Offre not found",
      });
    }

    if (offre.isActive === false) {
      return res.status(400).json({
        message: "This offer is not active",
      });
    }

    const priceNumber = Number(offre.prix);

    if (!Number.isFinite(priceNumber) || priceNumber <= 0) {
      return res.status(400).json({
        message: "Offer price must be greater than 0 for Stripe payment",
      });
    }

    const oldActiveSubscription = await ParentOffre.findOne({
      where: {
        parentId: parent.idp,
        status: "active",
      },
    });

    if (oldActiveSubscription) {
      return res.status(400).json({
        message:
          "Parent already has an active offer. Cancel current subscription before choosing a new offer.",
        activeSubscription: oldActiveSubscription,
      });
    }

    let stripeCustomerId = parent.stripeCustomerId;

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: parent.email,
        name: `${parent.nom || ""} ${parent.prenom || ""}`.trim(),
        phone: parent.phoneNumber || undefined,
        metadata: {
          parentId: String(parent.idp),
        },
      });

      stripeCustomerId = customer.id;

      await parent.update({
        stripeCustomerId,
      });
    }

    const payment = await Payment.create({
      parentId: parent.idp,
      offreId: offre.id,
      userName: parent.nom,
      userLastName: parent.prenom,
      userEmail: parent.email,
      offreTitle: offre.titre,
      nbrEnfant: offre.nbrEnfant,
      amount: priceNumber,
      currency: (offre.devise || "eur").toLowerCase(),
      status: "pending",
    });

    const recurring = getRecurringInterval(offre.duree);

    const product = await stripe.products.create({
      name: offre.titre,
      description: offre.sousTitre || undefined,
      metadata: {
        offreId: String(offre.id),
      },
    });

    const price = await stripe.prices.create({
      unit_amount: Math.round(priceNumber * 100),
      currency: (offre.devise || "eur").toLowerCase(),
      recurring: {
        interval: recurring.interval,
        interval_count: recurring.interval_count,
      },
      product: product.id,
      metadata: {
        offreId: String(offre.id),
      },
    });

    const subscription = await stripe.subscriptions.create({
      customer: stripeCustomerId,
      items: [
        {
          price: price.id,
        },
      ],
      payment_behavior: "default_incomplete",
      payment_settings: {
        save_default_payment_method: "on_subscription",
      },
      metadata: {
        paymentId: String(payment.id),
        parentId: String(parent.idp),
        offreId: String(offre.id),
      },
      expand: [
        "latest_invoice.payment_intent",
        "latest_invoice.confirmation_secret",
      ],
    });

    const invoice =
      subscription.latest_invoice &&
      typeof subscription.latest_invoice !== "string"
        ? subscription.latest_invoice
        : null;

    const paymentIntent =
      invoice &&
      invoice.payment_intent &&
      typeof invoice.payment_intent !== "string"
        ? invoice.payment_intent
        : null;

    const confirmationSecret =
      invoice &&
      invoice.confirmation_secret &&
      typeof invoice.confirmation_secret !== "string"
        ? invoice.confirmation_secret
        : null;

    const clientSecret =
      paymentIntent?.client_secret ||
      confirmationSecret?.client_secret ||
      null;

    if (!invoice || !clientSecret) {
      console.error("No Stripe client secret for subscription:", {
        subscriptionId: subscription.id,
        subscriptionStatus: subscription.status,
        invoiceId: invoice?.id || null,
        invoiceStatus: invoice?.status || null,
        paymentIntent: invoice?.payment_intent || null,
        confirmationSecret: invoice?.confirmation_secret || null,
        amountDue: invoice?.amount_due || null,
        currency: invoice?.currency || null,
      });

      await payment.update({
        stripeSubscriptionId: subscription.id,
        stripeInvoiceId: invoice?.id || null,
        status: "failed",
      });

      return res.status(500).json({
        message: "Unable to create Stripe client secret for subscription",
      });
    }

    const ephemeralKey = await stripe.ephemeralKeys.create(
      {
        customer: stripeCustomerId,
      },
      {
        apiVersion: "2024-06-20",
      }
    );

    await payment.update({
      stripeSubscriptionId: subscription.id,
      stripeInvoiceId: invoice.id,
      stripePaymentIntentId: paymentIntent?.id || null,
      status: "pending",
    });

    return res.status(200).json({
      message: "PaymentSheet subscription created successfully",
      paymentId: payment.id,
      subscriptionId: subscription.id,
      paymentIntentClientSecret: clientSecret,
      customerId: stripeCustomerId,
      customerEphemeralKeySecret: ephemeralKey.secret,
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
    });
  } catch (error) {
    console.error("Create PaymentSheet subscription error:", error);

    return res.status(500).json({
      message: "Failed to create PaymentSheet subscription",
      error: error.message,
    });
  }
};


///////////////////////////////////
exports.confirmPaymentSheetSubscription = async (req, res) => {
  try {
    const { parentId, paymentId, subscriptionId } = req.body;

    if (!parentId || !paymentId || !subscriptionId) {
      return res.status(400).json({
        success: false,
        message: "parentId, paymentId and subscriptionId are required",
      });
    }

    const payment = await Payment.findByPk(paymentId);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    if (Number(payment.parentId) !== Number(parentId)) {
      return res.status(403).json({
        success: false,
        message: "Payment does not belong to this parent",
      });
    }

    const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ["latest_invoice.payment_intent"],
    });

    if (
      subscription.status !== "active" &&
      subscription.status !== "trialing"
    ) {
      return res.status(409).json({
        success: false,
        message: "Subscription is not active yet",
        subscriptionStatus: subscription.status,
      });
    }

    const invoice =
      subscription.latest_invoice &&
      typeof subscription.latest_invoice !== "string"
        ? subscription.latest_invoice
        : null;

    const result = await activateSubscriptionFromStripeSubscription({
      stripeSubscriptionId: subscriptionId,
      invoice,
    });

    if (!result.success) {
      return res.status(409).json({
        success: false,
        message: "Subscription activation failed",
        reason: result.reason,
      });
    }

    const activeSubscription = await ParentOffre.findOne({
      where: {
        stripeSubscriptionId: subscriptionId,
      },
      include: [
        {
          model: Offre,
          as: "offre",
        },
        {
          model: Payment,
          as: "payment",
        },
      ],
    });

    return res.status(200).json({
      success: true,
      message: "Subscription confirmed and activated",
      activeSubscription,
    });
  } catch (error) {
    console.error("Confirm PaymentSheet subscription error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to confirm subscription",
      error: error.message,
    });
  }
};