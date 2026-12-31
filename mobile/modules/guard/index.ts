import { requireNativeModule } from "expo";
import type { GuardModule } from "./types";

export type { Access, GuardStatus, PhoneApp, RuleStatus } from "./types";
export default requireNativeModule<GuardModule>("Guard");
