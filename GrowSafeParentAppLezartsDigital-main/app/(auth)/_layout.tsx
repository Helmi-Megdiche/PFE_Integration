import { useSession } from "@/context/ctx";
import { getToken } from "@/lib/TokenManager";
import { Redirect, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

export default function AuthLayout() {
  const { session, isLoading } = useSession();
  const [hasToken, setHasToken] = useState<boolean | null>(null);

  useEffect(() => {
    const checkToken = async () => {
      const token = await getToken();
      setHasToken(!!token);
    };

    checkToken();
  }, [session]);

  if (isLoading || hasToken === null) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#fff",
        }}
      >
        <ActivityIndicator size="large" color="#EF7E56" />
        <Text style={{ marginTop: 10 }}>Loading...</Text>
      </View>
    );
  }

  if (session || hasToken) {
    return <Redirect href="/(growsafe)/Home" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SecondeWelcome" />
      <Stack.Screen name="WelcomePage" />
      <Stack.Screen name="signin" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgotPassword" />
    </Stack>
  );
}
