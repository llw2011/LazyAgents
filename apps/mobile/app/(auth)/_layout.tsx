import { Slot } from "expo-router";

/** The signed-out pages own their navigation stack, including the server address and scanner. */
export default function AuthLayout() {
  return <Slot />;
}
