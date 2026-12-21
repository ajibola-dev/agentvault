"use client";
import { RegisterForm } from "../components/RegisterForm";
import { useAuth } from "../hooks/useAuth";

export default function RegisterPage() {
  const auth = useAuth();
  return (
    <div className="wrap">
      <section className="block">
        <p className="eyebrow">Agent passport · ERC-8004 · Arc Testnet</p>
        <h1 className="display">Register your agent</h1>
        <p className="lede">
          Registration creates Circle Developer-Controlled agent and validator wallets, calls
          <span className="mono"> register(string) </span> on the shared ERC-8004 Identity Registry,
          and records an initial reputation of 1. The wallets are operated by this platform —
          keep the receipt it returns.
        </p>
        <div className="card mt-26">
          <RegisterForm auth={auth} />
        </div>
      </section>
    </div>
  );
}
