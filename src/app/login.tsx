import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { useSessionStore } from "@/lib/auth/session";
import { useNotificationStore } from "@/lib/notifications/store";
import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Text } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

export default function LoginScreen() {
  const [email, setEmail] = useState("agent@nyumban.test");
  const [password, setPassword] = useState("Kireka2026!");
  const [submitting, setSubmitting] = useState(false);
  const signIn = useSessionStore((s) => s.signIn);
  const showNotification = useNotificationStore((s) => s.show);

  const onSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await signIn(email, password);
      console.log("Login response:", JSON.stringify(res, null, 2));
    } catch {
      const message = useSessionStore.getState().error;
      if (message) showNotification(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-white"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Animated.View className="flex-1 pt-32 gap-3 px-6">
        <Animated.View entering={FadeInDown.duration(400)}>
          <Image
            source={require("../../assets/images/icon.png")}
            className="h-32 w-32 self-center"
          />
          <Text className="font-league_bold text-3xl text-neutral-900">
            Welcome back to Nyumban
          </Text>
          <Text className="mb-3 font-league_regular text-base text-neutral-500">
            Sign in to continue.
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).duration(400)}>
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            editable={!submitting}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(140).duration(400)}>
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            secureToggle
            editable={!submitting}
          />
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(200).duration(400)}
          className="mt-6"
        >
          <Button title="Sign in" onPress={onSubmit} loading={submitting} />
        </Animated.View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}
