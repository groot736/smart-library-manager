import { useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuthStore } from "../store/auth";

export const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();

  const [create, setCreate] = useState(false);
  const [name, setName] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      const res = await api.post(create ? "/auth/register" : "/auth/login", { email, password, name });
      setAuth(res.data.token, res.data.user, res.data.refreshToken);
      navigate(res.data.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message = (error.response?.data as { message?: string } | undefined)?.message;
        setError(message ?? "Login failed. Make sure backend is running and seed data exists.");
      } else {
        setError("Login failed. Make sure backend is running and seed data exists.");
      }
    }
  };

  return <form onSubmit={submit} className="glass mx-auto my-12 max-w-md space-y-5 rounded-3xl p-7">
    <p className="text-xs uppercase tracking-widest">UniLib AI · Library card</p>
    <h1 className="text-3xl font-bold">{create ? "Join the library" : "Welcome back"}</h1>
    {create && <input required minLength={2} className="field w-full" aria-label="Name" placeholder="Name" value={name} onChange={e=>setName(e.target.value)}/>}
    <input required type="email" autoComplete="username" className="field w-full" aria-label="Email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)}/>
    <input required type="password" minLength={8} maxLength={72} autoComplete={create ? "new-password":"current-password"} className="field w-full" aria-label="Password" placeholder="Password · 8 or more characters" value={password} onChange={e=>setPassword(e.target.value)}/>
    {error && <p role="alert">{error}</p>}
    <button type="submit" className="action-btn w-full bg-emerald-500/30">{create ? "Create student account":"Sign in"}</button>
    <button type="button" className="w-full underline" onClick={()=>{setCreate(!create);setError("");}}>{create ? "Already a member? Sign in":"Create a student account"}</button>
  </form>;
};
