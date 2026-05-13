import { useState, useEffect } from "react";
import { supabase } from "./lib/supabase";

const CATEGORIES = [
  { emoji: "🍾", label: "Drinks" },
  { emoji: "🍽️", label: "Food" },
  { emoji: "🏨", label: "Hotel" },
  { emoji: "🚗", label: "Transport" },
  { emoji: "🎉", label: "Activity" },
  { emoji: "🎁", label: "Gift" },
  { emoji: "🎰", label: "Entertainment" },
  { emoji: "💊", label: "Misc" },
];

const COLORS = [
  "#E8D5B7","#C9B99A","#B5A082","#D4C5A9","#E2D4BC","#CABFA6","#D8CDB5","#BFB49C"
];

function initials(name) {
  return name.trim().split(" ").map(w => w[0]).join("").toUpperCase().slice(0,2);
}

function Avatar({ name, isBachelor, size = 36 }) {
  const bg = isBachelor ? "#1A1208" : COLORS[name.charCodeAt(0) % COLORS.length];
  const color = isBachelor ? "#F0D48A" : "#3D2E1A";
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      background: bg, color, display: "flex",
      alignItems: "center", justifyContent: "center",
      fontSize: size * 0.36, fontWeight: 700,
      flexShrink: 0, border: isBachelor ? "1.5px solid #C9A84C" : "1.5px solid rgba(61,46,26,0.15)",
      fontFamily: "'DM Sans', sans-serif",
      letterSpacing: "0.02em"
    }}>
      {isBachelor ? "👑" : initials(name)}
    </div>
  );
}

export default function Vattu() {
  const [tab, setTab] = useState("people");
  const [tripName] = useState("Ireland Galway Trip");
  const [people, setPeople] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nameInput, setNameInput] = useState("");
  const [isBachelor, setIsBachelor] = useState(false);

  // Expense form
  const [showForm, setShowForm] = useState(false);
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expCat, setExpCat] = useState("🍾");
  const [expPayer, setExpPayer] = useState("");
  const [expSplit, setExpSplit] = useState([]);

  const nonBachelors = people.filter(p => !p.isBachelor);

  // ── LOAD + REALTIME ──────────────────────────
  useEffect(() => {
    loadAll();

    const peopleSub = supabase
      .channel("people-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "people" }, loadPeople)
      .subscribe();

    const expensesSub = supabase
      .channel("expenses-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "expenses" }, loadExpenses)
      .subscribe();

    return () => {
      supabase.removeChannel(peopleSub);
      supabase.removeChannel(expensesSub);
    };
  }, []);

  async function loadAll() {
    setLoading(true);
    await Promise.all([loadPeople(), loadExpenses()]);
    setLoading(false);
  }

  async function loadPeople() {
    const { data } = await supabase.from("people").select("*").order("id");
    if (data) setPeople(data.map(p => ({ id: p.id, name: p.name, isBachelor: p.is_bachelor })));
  }

  async function loadExpenses() {
    const { data } = await supabase.from("expenses").select("*").order("id");
    if (data) setExpenses(data.map(e => ({
      id: e.id, desc: e.description, amount: parseFloat(e.amount),
      category: e.category, paidBy: e.paid_by,
      splitAmong: e.split_among, date: e.date,
    })));
  }

  // ── PEOPLE ──────────────────────────
  async function addPerson() {
    const name = nameInput.trim();
    if (!name) return;
    if (isBachelor && people.some(p => p.isBachelor)) {
      alert("Only one bachelor per party 👑");
      return;
    }
    const id = Date.now();
    const { error } = await supabase.from("people").insert({ id, name, is_bachelor: isBachelor });
    if (error) { alert("Could not add person: " + error.message); return; }
    setNameInput("");
    setIsBachelor(false);
    loadPeople();
  }

  async function removePerson(id) {
    const person = people.find(p => p.id === id);
    if (!confirm(`Remove ${person?.name}? This will also delete their expenses.`)) return;
    const { data } = await supabase.from("expenses").select("id, split_among");
    if (data) {
      for (const e of data) {
        const updated = e.split_among.filter(pid => pid !== id);
        if (updated.length !== e.split_among.length) {
          await supabase.from("expenses").update({ split_among: updated }).eq("id", e.id);
        }
      }
    }
    await supabase.from("expenses").delete().eq("paid_by", id);
    await supabase.from("people").delete().eq("id", id);
    loadPeople();
    loadExpenses();
  }

  // ── EXPENSES ────────────────────────
  function openForm() {
    if (people.length < 1) { alert("Add at least one person first!"); return; }
    setExpDesc(""); setExpAmount(""); setExpCat("🍾"); setExpPayer("");
    setExpSplit(nonBachelors.map(p => p.id));
    setShowForm(true);
  }

  function toggleSplit(id) {
    setExpSplit(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }

  async function addExpense() {
    if (!expDesc.trim()) { alert("Add a description"); return; }
    const amt = parseFloat(expAmount);
    if (!amt || amt <= 0) { alert("Enter a valid amount"); return; }
    if (!expPayer) { alert("Who paid?"); return; }
    if (expSplit.length === 0) { alert("Select at least one person to split with"); return; }
    const id = Date.now();
    const { error } = await supabase.from("expenses").insert({
      id,
      description: expDesc.trim(),
      amount: amt,
      category: expCat,
      paid_by: parseInt(expPayer),
      split_among: expSplit.map(Number),
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })
    });
    if (error) { alert("Could not save expense: " + error.message); return; }
    setShowForm(false);
    loadExpenses();
  }

  async function removeExpense(id) {
    const expense = expenses.find(e => e.id === id);
    if (!confirm(`Remove "${expense?.desc}"?`)) return;
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) { alert("Could not remove expense: " + error.message); return; }
    loadExpenses();
  }

  // ── BALANCES ─────────────────────────
  function computeBalances() {
    const bal = {};
    people.forEach(p => { bal[p.id] = 0; });
    expenses.forEach(e => {
      if (!e.paidBy || e.splitAmong.length === 0) return;
      const share = e.amount / e.splitAmong.length;
      bal[e.paidBy] = (bal[e.paidBy] || 0) + e.amount;
      e.splitAmong.forEach(pid => { bal[pid] = (bal[pid] || 0) - share; });
    });
    return bal;
  }

  function simplifyDebts(balances) {
    const owes = [], owed = [];
    Object.entries(balances).forEach(([id, b]) => {
      const pid = parseInt(id);
      if (b < -0.01) owes.push({ id: pid, amount: -b });
      else if (b > 0.01) owed.push({ id: pid, amount: b });
    });
    const txns = [];
    let i = 0, j = 0;
    const o = owes.map(x => ({...x})), r = owed.map(x => ({...x}));
    while (i < o.length && j < r.length) {
      const amt = Math.min(o[i].amount, r[j].amount);
      if (amt > 0.01) txns.push({ from: o[i].id, to: r[j].id, amount: amt });
      o[i].amount -= amt; r[j].amount -= amt;
      if (o[i].amount < 0.01) i++;
      if (r[j].amount < 0.01) j++;
    }
    return txns;
  }

  const balances = computeBalances();
  const transactions = simplifyDebts(balances);
  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);

  function personExpenseTotal(pid) {
    return expenses.reduce((sum, e) => {
      if (e.splitAmong.includes(pid)) return sum + e.amount / e.splitAmong.length;
      return sum;
    }, 0);
  }

  const s = {
    root: { fontFamily: "'DM Sans', sans-serif", background: "#FDFAF4", minHeight: "100vh", color: "#1A1208" },
    header: { background: "#1A1208", padding: "24px 20px 18px", textAlign: "center" },
    logo: { fontFamily: "'Playfair Display', serif", fontSize: 48, fontWeight: 900, color: "#F0D48A", letterSpacing: "-1px", lineHeight: 1 },
    tabs: { display: "flex", background: "#120D04", borderBottom: "1px solid rgba(201,168,76,0.2)", position: "sticky", top: 0, zIndex: 10, paddingTop: "env(safe-area-inset-top, 0px)" },
    body: { maxWidth: 600, margin: "0 auto", padding: "20px 16px calc(env(safe-area-inset-bottom, 0px) + 60px)" },
  };

  function TabBtn({ id, label }) {
    const active = tab === id;
    return (
      <button onClick={() => setTab(id)} style={{
        flex: 1, padding: "16px 8px", background: "none", border: "none",
        borderBottom: active ? "2.5px solid #C9A84C" : "2.5px solid transparent",
        color: active ? "#F0D48A" : "#7A6540",
        fontFamily: "'DM Sans', sans-serif", fontSize: 12,
        fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase",
        cursor: "pointer", transition: "all 0.15s",
      }}>{label}</button>
    );
  }

  const livePerPerson = expAmount && parseFloat(expAmount) > 0 && expSplit.length > 0
    ? (parseFloat(expAmount) / expSplit.length).toFixed(2)
    : null;

  if (loading) {
    return (
      <div style={{ ...s.root, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet" />
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 40, color: "#C9A84C" }}>👑</div>
          <div style={{ fontSize: 14, color: "#9B8560", marginTop: 8 }}>Loading…</div>
        </div>
      </div>
    );
  }

  return (
    <div style={s.root}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet" />

      {/* HEADER */}
      <div style={s.header}>
        <div style={s.logo}>👑 Vattu</div>
        <div style={{ color: "#C9A84C", fontSize: 14, fontWeight: 500, marginTop: 6, letterSpacing: "0.04em" }}>
          {tripName}
        </div>
      </div>

      {/* TABS */}
      <div style={s.tabs}>
        <TabBtn id="people" label="People" />
        <TabBtn id="expenses" label="Expenses" />
        <TabBtn id="balances" label="Settle Up" />
      </div>

      <div style={s.body}>

        {/* ═══════ PEOPLE TAB ═══════ */}
        {tab === "people" && (
          <div>
            <Section title="Add your crew" sub="Toggle 👑 to mark the bachelor" />

            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input
                value={nameInput} onChange={e => setNameInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addPerson()}
                placeholder="Name…"
                style={inputStyle}
              />
              <button onClick={addPerson} style={goldBtn}>Add</button>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20, cursor: "pointer" }}>
              <div
                onClick={() => setIsBachelor(v => !v)}
                style={{
                  width: 40, height: 22, borderRadius: 11,
                  background: isBachelor ? "#C9A84C" : "#C8BB9E",
                  position: "relative", cursor: "pointer", transition: "background 0.2s", flexShrink: 0
                }}
              >
                <div style={{
                  position: "absolute", width: 16, height: 16, borderRadius: 8,
                  background: "#fff", top: 3,
                  left: isBachelor ? 21 : 3, transition: "left 0.2s"
                }} />
              </div>
              <span style={{ fontSize: 13, color: "#5C4A1E" }}>
                Mark as bachelor 👑
              </span>
            </label>

            {people.length === 0 ? (
              <Empty icon="🥂" msg="Add your squad above!" />
            ) : (
              <div>
                {people.map(p => (
                  <div key={p.id} style={{
                    display: "flex", alignItems: "center", gap: 12,
                    padding: "12px 0", borderBottom: "1px solid rgba(201,168,76,0.15)"
                  }}>
                    <Avatar name={p.name} isBachelor={p.isBachelor} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: "#9B8560", marginTop: 1 }}>
                        Splitting equally
                      </div>
                    </div>
                    <button onClick={() => removePerson(p.id)} style={ghostBtn}>Remove</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ═══════ EXPENSES TAB ═══════ */}
        {tab === "expenses" && (
          <div>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16 }}>
              <div>
                <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 700 }}>Expenses</div>
                <div style={{ fontSize: 13, color: "#9B8560", marginTop: 2 }}>
                  {expenses.length} expense{expenses.length !== 1 ? "s" : ""} · ${totalSpent.toFixed(2)} total
                </div>
              </div>
              <button onClick={openForm} style={{ ...goldBtn, padding: "8px 16px", fontSize: 13 }}>+ Add</button>
            </div>

            {/* Add Expense Form */}
            {showForm && (
              <div style={{ background: "#fff", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 14, padding: 20, marginBottom: 16 }}>
                <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, marginBottom: 16 }}>New Expense</div>

                <FormLabel>Description</FormLabel>
                <input value={expDesc} onChange={e => setExpDesc(e.target.value)} placeholder="Bar tab, dinner, hotel…" style={inputStyle} />

                <FormLabel>Amount ($)</FormLabel>
                <input
                  type="number" inputMode="decimal" value={expAmount}
                  onChange={e => setExpAmount(e.target.value)}
                  placeholder="0.00" style={inputStyle}
                />
                {livePerPerson && (
                  <div style={{ fontSize: 12, color: "#C9A84C", fontWeight: 600, marginTop: 5 }}>
                    ${livePerPerson} per person · {expSplit.length} splitting
                  </div>
                )}

                <FormLabel>Category</FormLabel>
                <select value={expCat} onChange={e => setExpCat(e.target.value)} style={inputStyle}>
                  {CATEGORIES.map(c => <option key={c.emoji} value={c.emoji}>{c.emoji} {c.label}</option>)}
                </select>

                <FormLabel>Paid by</FormLabel>
                <select value={expPayer} onChange={e => setExpPayer(e.target.value)} style={inputStyle}>
                  <option value="">— Select —</option>
                  {people.map(p => <option key={p.id} value={p.id}>{p.isBachelor ? "👑 " : ""}{p.name}</option>)}
                </select>

                <FormLabel>Split among</FormLabel>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
                  {people.map(p => {
                    const sel = expSplit.includes(p.id);
                    return (
                      <button key={p.id} onClick={() => toggleSplit(p.id)} style={{
                        padding: "10px 16px", borderRadius: 20, border: "1px solid",
                        borderColor: sel ? "#C9A84C" : "rgba(201,168,76,0.25)",
                        background: sel ? "#1A1208" : "#FDF8EE",
                        color: sel ? "#F0D48A" : "#5C4A1E",
                        fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                        fontWeight: 500, cursor: "pointer", transition: "all 0.15s"
                      }}>{p.isBachelor ? "👑 " : ""}{p.name}</button>
                    );
                  })}
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => setShowForm(false)} style={{ ...ghostBtn, flex: 1, padding: "10px" }}>Cancel</button>
                  <button onClick={addExpense} style={{ ...goldBtn, flex: 2 }}>Add Expense</button>
                </div>
              </div>
            )}

            {expenses.length === 0 ? (
              <Empty icon="🧾" msg="No expenses yet — tap + Add!" />
            ) : (
              expenses.map(e => {
                const payer = people.find(p => p.id === e.paidBy);
                const perHead = e.amount / e.splitAmong.length;
                const splitNames = e.splitAmong.map(id => people.find(p => p.id === id)?.name).filter(Boolean);
                return (
                  <div key={e.id} style={{
                    display: "flex", alignItems: "flex-start", gap: 12,
                    padding: "14px 0", borderBottom: "1px solid rgba(201,168,76,0.15)"
                  }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 10,
                      background: "#FBF5E6", display: "flex",
                      alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0
                    }}>{e.category}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 600 }}>{e.desc}</div>
                      <div style={{ fontSize: 12, color: "#9B8560", marginTop: 2 }}>
                        Paid by <strong>{payer?.name ?? "?"}</strong> · {e.date}
                      </div>
                      <div style={{ fontSize: 12, color: "#9B8560", marginTop: 2 }}>
                        Split: {splitNames.join(", ")}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700 }}>
                        ${e.amount.toFixed(2)}
                      </div>
                      <div style={{ fontSize: 11, color: "#C9A84C", fontWeight: 600 }}>
                        ${perHead.toFixed(2)}/ea
                      </div>
                      <button onClick={() => removeExpense(e.id)} style={{ ...ghostBtn, marginTop: 6, fontSize: 12, padding: "8px 12px", color: "#C0392B", borderColor: "#E8C5C2" }}>
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ═══════ SETTLE UP TAB ═══════ */}
        {tab === "balances" && (
          <div>
            <Section title="Settle up" sub="Full breakdown & who pays who 💸" />

            {people.length === 0 || expenses.length === 0 ? (
              <Empty icon="💸" msg="Add people & expenses to see who pays who" />
            ) : (
              <>
                {/* Stats */}
                <div style={{ marginBottom: 20 }}>
                  <StatCard label="Total spent" value={`$${totalSpent.toFixed(2)}`} />
                </div>

                {/* ── BREAKDOWN TABLE ── */}
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9B8560", marginBottom: 10 }}>
                  Expense Breakdown
                </div>
                <div style={{ overflowX: "auto", marginBottom: 24, borderRadius: 12, border: "1px solid rgba(201,168,76,0.2)" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, minWidth: 300 }}>
                    <thead>
                      <tr style={{ background: "#1A1208" }}>
                        <th style={thStyle({ left: true })}>Expense</th>
                        <th style={thStyle({})}>Total</th>
                        {people.map(p => (
                          <th key={p.id} style={thStyle({ bachelor: p.isBachelor })}>
                            {p.isBachelor ? "👑 " : ""}{p.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((e, idx) => {
                        const perHead = e.amount / e.splitAmong.length;
                        return (
                          <tr key={e.id} style={{ background: idx % 2 === 0 ? "#fff" : "#FDFAF4", borderTop: "1px solid rgba(201,168,76,0.1)" }}>
                            <td style={tdStyle({ left: true })}>
                              {e.category} {e.desc}
                            </td>
                            <td style={tdStyle({ bold: true })}>
                              ${e.amount.toFixed(2)}
                            </td>
                            {people.map(p => {
                              const included = e.splitAmong.includes(p.id);
                              return (
                                <td key={p.id} style={tdStyle({ muted: !included })}>
                                  {included ? `$${perHead.toFixed(2)}` : "—"}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                      <tr style={{ background: "#FBF5E6", borderTop: "2px solid rgba(201,168,76,0.3)" }}>
                        <td style={tdStyle({ left: true, bold: true })}>Total</td>
                        <td style={tdStyle({ bold: true })}>${totalSpent.toFixed(2)}</td>
                        {people.map(p => {
                          const total = personExpenseTotal(p.id);
                          return (
                            <td key={p.id} style={tdStyle({ bold: true })}>
                              {total > 0 ? `$${total.toFixed(2)}` : "—"}
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* ── BALANCES ── */}
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9B8560", marginBottom: 10 }}>
                  Balances
                </div>
                {people.map(p => {
                  const bal = balances[p.id] ?? 0;
                  const isSettled = Math.abs(bal) < 0.01;
                  const isOwed = bal > 0.01;
                  return (
                    <div key={p.id} style={{
                      display: "flex", alignItems: "center", gap: 12,
                      padding: "12px 0", borderBottom: "1px solid rgba(201,168,76,0.12)"
                    }}>
                      <Avatar name={p.name} isBachelor={p.isBachelor} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>{p.name}</div>
                        <div style={{ fontSize: 11, color: "#9B8560", marginTop: 1 }}>
                          {isSettled ? "All settled" : isOwed ? "Gets back" : "Owes"}
                        </div>
                      </div>
                      <div style={{
                        fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700,
                        color: isSettled ? "#9B8560" : isOwed ? "#1D7A4F" : "#C0392B"
                      }}>
                        ${Math.abs(bal).toFixed(2)}
                      </div>
                    </div>
                  );
                })}

                {/* ── TRANSACTIONS ── */}
                {transactions.length > 0 && (
                  <>
                    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9B8560", margin: "20px 0 10px" }}>
                      Pay these amounts
                    </div>
                    {transactions.map((t, i) => {
                      const from = people.find(p => p.id === t.from);
                      const to = people.find(p => p.id === t.to);
                      return (
                        <div key={i} style={{
                          background: "#fff", borderRadius: 14, padding: "18px 20px",
                          marginBottom: 10, border: "1px solid rgba(201,168,76,0.2)",
                        }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div style={{ textAlign: "center", minWidth: 54 }}>
                              <Avatar name={from?.name ?? "?"} size={44} />
                              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 5, color: "#1A1208" }}>{from?.name}</div>
                            </div>
                            <div style={{ flex: 1, textAlign: "center" }}>
                              <div style={{ fontSize: 10, color: "#9B8560", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 2 }}>owes</div>
                              <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, fontWeight: 900, color: "#1A1208", lineHeight: 1 }}>
                                ${t.amount.toFixed(2)}
                              </div>
                              <div style={{ fontSize: 18, color: "#C9A84C", marginTop: 2 }}>→</div>
                            </div>
                            <div style={{ textAlign: "center", minWidth: 54 }}>
                              <Avatar name={to?.name ?? "?"} size={44} />
                              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 5, color: "#1A1208" }}>{to?.name}</div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}

                {transactions.length === 0 && (
                  <div style={{ textAlign: "center", padding: "30px 20px", color: "#9B8560", fontSize: 14 }}>
                    🎊 All settled up!
                  </div>
                )}
              </>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

// ── HELPERS ───────────────────────────────────
function Section({ title, sub }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 700 }}>{title}</div>
      {sub && <div style={{ fontSize: 13, color: "#9B8560", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function FormLabel({ children }) {
  return <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9B8560", margin: "12px 0 5px" }}>{children}</div>;
}

function Empty({ icon, msg }) {
  return (
    <div style={{ textAlign: "center", padding: "40px 20px", color: "#9B8560" }}>
      <div style={{ fontSize: 40, marginBottom: 10 }}>{icon}</div>
      <div style={{ fontSize: 14 }}>{msg}</div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div style={{ background: "#1A1208", borderRadius: 12, padding: "14px 16px" }}>
      <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 700, color: "#F0D48A" }}>{value}</div>
      <div style={{ fontSize: 11, color: "#7A6540", textTransform: "uppercase", letterSpacing: "0.08em", marginTop: 3 }}>{label}</div>
    </div>
  );
}

function thStyle({ left, bachelor } = {}) {
  return {
    textAlign: left ? "left" : "right",
    padding: "10px 12px",
    color: bachelor ? "#C9A84C" : "#F0D48A",
    fontWeight: 600,
    whiteSpace: "nowrap",
    fontSize: 12,
  };
}

function tdStyle({ left, bold, muted } = {}) {
  return {
    padding: "9px 12px",
    textAlign: left ? "left" : "right",
    fontWeight: bold ? 700 : 400,
    color: muted ? "#C8BB9E" : "#1A1208",
    whiteSpace: "nowrap",
    fontSize: 12,
  };
}

const inputStyle = {
  width: "100%", padding: "12px 14px",
  border: "1px solid rgba(201,168,76,0.3)", borderRadius: 8,
  fontFamily: "'DM Sans', sans-serif", fontSize: 16,
  color: "#1A1208", background: "#FDF8EE", outline: "none",
  boxSizing: "border-box", WebkitAppearance: "none",
};

const goldBtn = {
  background: "#C9A84C", color: "#1A1208",
  border: "none", borderRadius: 8,
  fontFamily: "'DM Sans', sans-serif", fontSize: 16,
  fontWeight: 700, padding: "12px 20px",
  cursor: "pointer", whiteSpace: "nowrap",
  transition: "background 0.15s",
  WebkitTapHighlightColor: "transparent",
};

const ghostBtn = {
  background: "transparent",
  border: "1px solid rgba(201,168,76,0.3)",
  borderRadius: 8, color: "#9B8560",
  fontFamily: "'DM Sans', sans-serif", fontSize: 14,
  fontWeight: 500, padding: "10px 14px",
  cursor: "pointer",
  WebkitTapHighlightColor: "transparent",
};
