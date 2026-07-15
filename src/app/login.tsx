import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { BoldText } from "@/components/texts/BoldText";
import { RegularText } from "@/components/texts/RegularText";
import { useSessionStore } from "@/lib/auth/session";
import { useNotificationStore } from "@/lib/notifications/store";
import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform } from "react-native";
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
    } catch {
      const message = useSessionStore.getState().error;
      if (message) showNotification(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-white dark:bg-neutral-900"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Animated.View className="flex-1 pt-32 gap-3 px-6">
        <Animated.View entering={FadeInDown.duration(400)}>
          <Image
            source={require("../../assets/images/icon-outline.png")}
            className="h-32 w-32 self-center"
          />
          <BoldText className="text-3xl">Welcome back to Nyumban</BoldText>
          <RegularText className="mb-3 text-base text-neutral-500 dark:text-neutral-400">
            Sign in to continue.
          </RegularText>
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
