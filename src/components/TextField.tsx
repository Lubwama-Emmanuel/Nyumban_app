import { MediumText } from "@/components/texts/MediumText";
import { useState } from "react";
import { Pressable, TextInput, TextInputProps, View } from "react-native";

type TextFieldProps = TextInputProps & {
  label: string;
  secureToggle?: boolean;
};

export function TextField({
  label,
  secureToggle = false,
  secureTextEntry,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <View className="gap-1.5">
      <MediumText className="text-sm text-neutral-700 dark:text-neutral-300">
        {label}
      </MediumText>
      <View
        className={`flex-row items-center rounded-full border ${
          focused ? "border-amber-500" : "border-neutral-300 dark:border-neutral-700"
        }`}
      >
        <TextInput
          className="flex-1 p-3 font-league_regular text-base text-neutral-900 dark:text-neutral-100"
          placeholderTextColor="#9ca3af"
          secureTextEntry={secureToggle ? !visible : secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...inputProps}
        />
        {secureToggle ? (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            className="px-3"
            hitSlop={8}
          >
            <MediumText className="text-sm text-amber-600 dark:text-amber-500">
              {visible ? "Hide" : "Show"}
            </MediumText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
