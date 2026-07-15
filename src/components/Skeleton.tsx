import { Skeleton as MotiSkeleton } from "moti/skeleton";
import type { ComponentProps } from "react";

const AMBER_SHIMMER_COLORS = ["#fde68a", "#fbbf24", "#fde68a"];
const AMBER_BASE_COLOR = "#fef3c7";

type SkeletonProps = ComponentProps<typeof MotiSkeleton>;

function Skeleton(props: SkeletonProps) {
  return (
    <MotiSkeleton
      colorMode="light"
      colors={AMBER_SHIMMER_COLORS}
      backgroundColor={AMBER_BASE_COLOR}
      {...props}
    />
  );
}

Skeleton.Group = MotiSkeleton.Group;

export { Skeleton };
