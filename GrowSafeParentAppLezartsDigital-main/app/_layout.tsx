import { Slot } from "expo-router";
import { SessionProvider } from "@/context/ctx";
import { StripeProvider } from "@stripe/stripe-react-native/src/components/StripeProvider";
import "@/i18n";

export default function RootLayout() {
  return (
    <StripeProvider
      publishableKey="pk_test_51TWyRtRN2JmJfs5q5xHGLJu4KERc1PdJcjRYeShZCGFdpsIbPl6WsXn6f8XWkjNuRFSlUM6DKoKnLoU7StfV4sTG00xNsBwSzB"
      merchantIdentifier="merchant.com.growsafe"
      urlScheme="appversionparent"
    >
      <SessionProvider>
        <Slot />
      </SessionProvider>
    </StripeProvider>
  );
}