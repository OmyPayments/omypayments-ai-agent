import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// === PAYMENT MUTATIONS (Replace PaymentStore methods) ===

export const addPayment = mutation({
  args: {
    serviceReferenceId: v.string(),
    omypaymentsInvoiceId: v.string(),
    amountCents: v.number(),
    status: v.union(
      v.literal("PENDING_USER_PAYMENT"), 
      v.literal("PAID"), 
      v.literal("FAILED")
    ),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    // Check if payment already exists
    const existing = await ctx.db
      .query("payments")
      .withIndex("by_service_ref", (q) => q.eq("serviceReferenceId", args.serviceReferenceId))
      .unique();

    if (existing) {
      // Update existing payment
      await ctx.db.patch(existing._id, {
        ...args,
        updatedAt: now,
      });
      return existing._id;
    } else {
      // Create new payment
      const paymentId = await ctx.db.insert("payments", {
        ...args,
        createdAt: now,
        updatedAt: now,
      });
      return paymentId;
    }
  },
});

export const updatePaymentStatus = mutation({
  args: {
    serviceReferenceId: v.string(),
    status: v.union(
      v.literal("PENDING_USER_PAYMENT"), 
      v.literal("PAID"), 
      v.literal("FAILED")
    ),
  },
  handler: async (ctx, args) => {
    const payment = await ctx.db
      .query("payments")
      .withIndex("by_service_ref", (q) => q.eq("serviceReferenceId", args.serviceReferenceId))
      .unique();

    if (!payment) {
      console.error(`Payment not found for serviceReferenceId: ${args.serviceReferenceId}`);
      return false;
    }

    await ctx.db.patch(payment._id, {
      status: args.status,
      updatedAt: Date.now(),
    });

    console.log(`🔄 Updated payment status: ${args.serviceReferenceId} -> ${args.status}`);
    return true;
  },
});

// === PAYMENT QUERIES (Replace PaymentStore getters) ===

export const getPayment = query({
  args: { serviceReferenceId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("payments")
      .withIndex("by_service_ref", (q) => q.eq("serviceReferenceId", args.serviceReferenceId))
      .unique();
  },
});

export const getPaymentByInvoiceId = query({
  args: { omypaymentsInvoiceId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("payments")
      .withIndex("by_invoice_id", (q) => q.eq("omypaymentsInvoiceId", args.omypaymentsInvoiceId))
      .unique();
  },
});

export const getAllPayments = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("payments")
      .withIndex("by_created_at")
      .order("desc")
      .take(100); // Latest 100 payments
  },
});

export const getPaymentsByStatus = query({
  args: { 
    status: v.union(
      v.literal("PENDING_USER_PAYMENT"), 
      v.literal("PAID"), 
      v.literal("FAILED")
    ) 
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("payments")
      .withIndex("by_status", (q) => q.eq("status", args.status))
      .take(50);
  },
});

// === CLEANUP FUNCTIONS ===

export const cleanupOldPayments = mutation({
  args: { daysOld: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const daysOld = args.daysOld ?? 30;
    const cutoffTime = Date.now() - (daysOld * 24 * 60 * 60 * 1000);
    
    const oldPayments = await ctx.db
      .query("payments")
      .withIndex("by_created_at", (q) => q.lt("createdAt", cutoffTime))
      .take(100); // Process in batches

    let deletedCount = 0;
    for (const payment of oldPayments) {
      await ctx.db.delete(payment._id);
      deletedCount++;
    }

    console.log(`🗑️ Cleaned up ${deletedCount} old payment records`);
    return deletedCount;
  },
});

export const clearAllPayments = mutation({
  args: {},
  handler: async (ctx) => {
    const allPayments = await ctx.db.query("payments").take(1000);
    let deletedCount = 0;
    
    for (const payment of allPayments) {
      await ctx.db.delete(payment._id);
      deletedCount++;
    }
    
    console.log(`🗑️ Cleared ${deletedCount} payment records`);
    return deletedCount;
  },
}); 