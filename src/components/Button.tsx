import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  Text,
} from "react-native";

type ButtonProps = Omit<PressableProps, "children"> & {
  title: string;
  loading?: boolean;
};

export function Button({
  title,
  loading = false,
  disabled,
  ...pressableProps
}: ButtonProps) {
  return (
    <Pressable
      className="mt-2 items-center rounded-full bg-amber-500 p-3.5 active:bg-amber-600 disabled:opacity-60"
      disabled={disabled || loading}
      {...pressableProps}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text className="font-league_semi_bold text-base text-white">
          {title}
        </Text>
      )}
    </Pressable>
  );
}
