import { db, auth } from "@/lib/firebase";
import { doc, setDoc } from "firebase/firestore";

// Helper to load Razorpay SDK dynamically
export const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && (window as any).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export interface RazorpayPaymentOptions {
  amount: number; // in Rupees (e.g. 199)
  moduleTitle: string;
  moduleId: string;
  teacherName?: string;
  teacherEmail?: string;
  teacherPhone?: string;
  onSuccess: (paymentId: string, orderId?: string) => void;
  onError?: (error: any) => void;
}

export const processRazorpayPayment = async (options: RazorpayPaymentOptions) => {
  const loaded = await loadRazorpayScript();
  if (!loaded) {
    throw new Error("रेझरपे SDK लोड होऊ शकले नाही. इंटरनेट कनेक्शन तपासा.");
  }

  const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  let razorpayKey = isLocalhost ? "rzp_test_TdQJUNjMtn0i6U" : (import.meta.env.VITE_RAZORPAY_KEY_ID || "rzp_live_TRgZXfPjk5xEuo");
  const amountInPaise = Math.round(options.amount * 100);

  let generatedOrderId: string | undefined = undefined;

  // On localhost, use Vite dev server endpoint to create test orders directly with Razorpay API
  // On production, use PHP endpoint on sgkbrainova.com
  const phpEndpoint = isLocalhost
    ? "/api/create_razorpay_order"
    : (import.meta.env.VITE_RAZORPAY_PHP_ENDPOINT || "https://sgkbrainova.com/create_razorpay_order.php");

  try {
    const res = await fetch(phpEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: options.amount,
        moduleId: options.moduleId,
        moduleTitle: options.moduleTitle,
      }),
    });
    const data = await res.json();
    console.log("[Razorpay Order Response]", res.status, data);
    if (res.ok && data && data.id) {
      generatedOrderId = data.id;
      if (data.key_id) {
        razorpayKey = data.key_id;
        console.log("[Razorpay] Using Key:", razorpayKey.substring(0, 14) + "...");
      }
      console.log("[Razorpay] Order ID created:", generatedOrderId);
    } else {
      console.warn("[Razorpay Order Error]", data?.error || data?.razorpay_msg || data);
    }
  } catch (err) {
    console.warn("Order creation endpoint not reached, attempting fallback checkout...", err);
  }

  const rzpOptions: any = {
    key: razorpayKey,
    amount: amountInPaise,
    currency: "INR",
    name: "Smart Learning With AI",
    description: `${options.moduleTitle} मॉड्यूल अनलॉक`,
    image: "https://cdn-icons-png.flaticon.com/512/2991/2991148.png",
    handler: function (response: any) {
      if (response && response.razorpay_payment_id) {
        const paymentId = String(response.razorpay_payment_id);
        const orderId = response.razorpay_order_id || generatedOrderId || "";
        // Log every individual Razorpay transaction immutably so overwritten module docs never lose payment history
        try {
          const currentUser = auth?.currentUser;
          setDoc(
            doc(db, "razorpay_transactions", paymentId),
            {
              id: paymentId,
              teacherId: currentUser?.uid || options.teacherEmail || "guest",
              teacherName: options.teacherName || currentUser?.displayName || "शिक्षक",
              teacherEmail: options.teacherEmail || currentUser?.email || "",
              teacherPhone: options.teacherPhone || "",
              moduleId: options.moduleId,
              moduleTitle: options.moduleTitle,
              amount: Number(options.amount) || 0,
              razorpayPaymentId: paymentId,
              razorpayOrderId: orderId,
              paymentMethod: "RAZORPAY",
              status: "SUCCESS",
              paidAt: new Date().toISOString(),
            },
            { merge: true }
          ).catch((e) => console.warn("Could not log razorpay transaction:", e));
        } catch (logErr) {
          console.warn("Razorpay transaction log skipped:", logErr);
        }

        options.onSuccess(paymentId, orderId || undefined);
      } else {
        if (options.onError) options.onError("पेमेंट ट्रान्सॅक्शन आयडी मिळाला नाही.");
      }
    },
    prefill: {
      name: options.teacherName || "शिक्षक",
      email: options.teacherEmail || "",
      contact: options.teacherPhone || "",
    },
    notes: {
      moduleId: options.moduleId,
      moduleTitle: options.moduleTitle,
    },
    theme: {
      color: "#2563eb",
    },
    modal: {
      ondismiss: function () {
        if (options.onError) {
          options.onError("पेमेंट रद्द केले गेले आहे. पुन्हा प्रयत्न करा.");
        }
      },
    },
  };

  // ✅ Always send order_id (localhost whitelisted in Razorpay Dashboard)
  if (generatedOrderId) {
    rzpOptions.order_id = generatedOrderId;
  }

  const razorpayInstance = new (window as any).Razorpay(rzpOptions);
  razorpayInstance.on("payment.failed", function (response: any) {
    if (options.onError) {
      options.onError(response.error?.description || "पेमेंट अयशस्वी झाले.");
    }
  });
  razorpayInstance.open();
};
