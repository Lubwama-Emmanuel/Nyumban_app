import { useState } from "react";
import { Pressable, Text, TextInput, TextInputProps, View } from "react-native";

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
      <Text className="font-league_medium text-sm text-neutral-700">
        {label}
      </Text>
      <View
        className={`flex-row items-center rounded-full border ${
          focused ? "border-amber-500" : "border-neutral-300"
        }`}
      >
        <TextInput
          className="flex-1 p-3 font-league_regular text-base text-neutral-900"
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
            <Text className="font-league_medium text-sm text-amber-600">
              {visible ? "Hide" : "Show"}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
