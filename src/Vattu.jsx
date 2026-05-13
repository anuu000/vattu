import { useState } from "react";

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
  const [people, setPeople] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [nameInput, setNameInput] = useState("");
  const [isBachelor, setIsBachelor] = useState(false);

  // Expense form
  const [showForm, setShowForm] = useState(false);
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expCat, setExpCat] = useState("🍾");
  const [expPayer, setExpPayer] = useState("");
  const [expSplit, setExpSplit] = useState([]);

  const bachelorId = people.find(p => p.isBachelor)?.id ?? null;
  const nonBachelors = people.filter(p => !p.isBachelor);

  // ── PEOPLE ──────────────────────────
  function addPerson() {
    const name = nameInput.trim();
    if (!name) return;
    if (isBachelor && people.some(p => p.isBachelor)) {
      alert("Only one bachelor per party 👑");
      return;
    }
    const id = Date.now();
    setPeople(prev => [...prev, { id, name, isBachelor }]);
    setNameInput("");
    setIsBachelor(false);
  }

  function removePerson(id) {
    setPeople(prev => prev.filter(p => p.id !== id));
    setExpenses(prev => prev.filter(e => e.paidBy !== id).map(e => ({
      ...e, splitAmong: e.splitAmong.filter(pid => pid !== id)
    })));
  }

  // ── EXPENSES ────────────────────────
  function openForm() {
    if (nonBachelors.length < 1) { alert("Add at least one non-bachelor person first!"); return; }
    setExpDesc(""); setExpAmount(""); setExpCat("🍾"); setExpPayer(""); 
    setExpSplit(nonBachelors.map(p => p.id));
    setShowForm(true);
  }

  function toggleSplit(id) {
    setExpSplit(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }

  function addExpense() {
    if (!expDesc.trim()) { alert("Add a description"); return; }
    const amt = parseFloat(expAmount);
    if (!amt || amt <= 0) { alert("Enter a valid amount"); return; }
    if (!expPayer) { alert("Who paid?"); return; }
    if (expSplit.length === 0) { alert("Select at least one person to split with"); return; }
    setExpenses(prev => [...prev, {
      id: Date.now(), desc: expDesc.trim(), amount: amt,
      category: expCat, paidBy: parseInt(expPayer),
      splitAmong: expSplit,
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })
    }]);
    setShowForm(false);
  }

  function removeExpense(id) {
    setExpenses(prev => prev.filter(e => e.id !== id));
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
    if (bachelorId != null) bal[bachelorId] = 0;
    return bal;
  }

  function simplifyDebts(balances) {
    const owes = [], owed = [];
    Object.entries(balances).forEach(([id, b]) => {
      const pid = parseInt(id);
      if (pid === bachelorId) return;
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

  const s = {
    root: {
      fontFamily: "'DM Sans', sans-serif",
      background: "#FDFAF4",
      minHeight: "100vh",
      color: "#1A1208",
    },
    header: {
      background: "#1A1208",
      padding: "24px 20px 18px",
      textAlign: "center",
    },
    logo: {
      fontFamily: "'Playfair Display', serif",
      fontSize: 48,
      fontWeight: 900,
      color: "#F0D48A",
      letterSpacing: "-1px",
      lineHeight: 1,
    },
    tabs: {
      display: "flex",
      background: "#120D04",
      borderBottom: "1px solid rgba(201,168,76,0.2)",
      position: "sticky",
      top: 0,
      zIndex: 10,
    },
    body: { maxWidth: 600, margin: "0 auto", padding: "20px 16px 60px" },
  };

  function TabBtn({ id, label }) {
    const active = tab === id;
    return (
      <button onClick={() => setTab(id)} style={{
        flex: 1, padding: "13px 8px", background: "none", border: "none",
        borderBottom: active ? "2.5px solid #C9A84C" : "2.5px solid transparent",
        color: active ? "#F0D48A" : "#7A6540",
        fontFamily: "'DM Sans', sans-serif", fontSize: 12,
        fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase",
        cursor: "pointer", transition: "all 0.15s",
      }}>{label}</button>
    );
  }

  return (
    <div style={s.root}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet" />

      {/* HEADER */}
      <div style={s.header}>
        <div style={s.logo}>👑 Vattu</div>
      </div>

      {/* TABS */}
      <div style={s.tabs}>
        <TabBtn id="people" label="People" />
        <TabBtn id="expenses" label="Expenses" />
        <TabBtn id="balances" label="Who Pays" />
      </div>

      <div style={s.body}>

        {/* ═══════ PEOPLE TAB ═══════ */}
        {tab === "people" && (
          <div>
            <Section title="Add your crew" sub="Mark the bachelor — he never splits 👑" />

            {/* Input row */}
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input
                value={nameInput} onChange={e => setNameInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addPerson()}
                placeholder="Name…"
                style={inputStyle}
              />
              <button onClick={addPerson} style={goldBtn}>Add</button>
            </div>

            {/* Bachelor toggle */}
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
                This person is the <strong>Bachelor 👑</strong> (never splits)
              </span>
            </label>

            {/* People list */}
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
                      <div style={{ fontSize: 11, color: p.isBachelor ? "#C9A84C" : "#9B8560", marginTop: 1 }}>
                        {p.isBachelor ? "👑 Bachelor — free ride" : "Splitting equally"}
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
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <Section title="Expenses" sub={`${expenses.length} expense${expenses.length !== 1 ? "s" : ""} · $${totalSpent.toFixed(2)} total`} inline />
              <button onClick={openForm} style={{ ...goldBtn, padding: "8px 16px", fontSize: 13 }}>+ Add</button>
            </div>

            {/* Add Expense Form */}
            {showForm && (
              <div style={{ background: "#fff", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 14, padding: 20, marginBottom: 16 }}>
                <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, marginBottom: 16 }}>New Expense</div>

                <FormLabel>Description</FormLabel>
                <input value={expDesc} onChange={e => setExpDesc(e.target.value)} placeholder="Bar tab, dinner, hotel…" style={inputStyle} />

                <FormLabel>Amount ($)</FormLabel>
                <input type="number" value={expAmount} onChange={e => setExpAmount(e.target.value)} placeholder="0.00" style={inputStyle} />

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
                <div style={{ fontSize: 11, color: "#C9A84C", marginBottom: 8 }}>
                  👑 Bachelor is auto-excluded
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
                  {nonBachelors.map(p => {
                    const sel = expSplit.includes(p.id);
                    return (
                      <button key={p.id} onClick={() => toggleSplit(p.id)} style={{
                        padding: "7px 14px", borderRadius: 20, border: "1px solid",
                        borderColor: sel ? "#C9A84C" : "rgba(201,168,76,0.25)",
                        background: sel ? "#1A1208" : "#FDF8EE",
                        color: sel ? "#F0D48A" : "#5C4A1E",
                        fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                        fontWeight: 500, cursor: "pointer", transition: "all 0.15s"
                      }}>{p.name}</button>
                    );
                  })}
                  {bachelorId && (
                    <div style={{
                      padding: "7px 14px", borderRadius: 20,
                      border: "1px solid rgba(201,168,76,0.2)",
                      background: "#F5F0E8", color: "#B0A080",
                      fontSize: 13, opacity: 0.5
                    }}>👑 {people.find(p => p.id === bachelorId)?.name} (free)</div>
                  )}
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
                      <button onClick={() => removeExpense(e.id)} style={{ ...ghostBtn, marginTop: 4, fontSize: 11, padding: "3px 8px", color: "#C0392B", borderColor: "#E8C5C2" }}>
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ═══════ BALANCES / WHO PAYS TAB ═══════ */}
        {tab === "balances" && (
          <div>
            <Section title="Who pays who" sub="Zelle each other to settle up 💸" />

            {/* Total Stats */}
            {expenses.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20 }}>
                <StatCard label="Total spent" value={`$${totalSpent.toFixed(2)}`} />
                <StatCard label="Splitting among" value={`${nonBachelors.length} people`} />
              </div>
            )}

            {/* Bachelor free-ride notice */}
            {bachelorId && (
              <div style={{
                background: "#1A1208", borderRadius: 12,
                padding: "12px 16px", marginBottom: 16,
                display: "flex", alignItems: "center", gap: 10
              }}>
                <span style={{ fontSize: 20 }}>👑</span>
                <span style={{ fontSize: 13, color: "#F0D48A" }}>
                  <strong>{people.find(p => p.id === bachelorId)?.name}</strong> owes $0.00 — squad covered!
                </span>
              </div>
            )}

            {/* Per-person balance list */}
            {people.length === 0 || expenses.length === 0 ? (
              <Empty icon="💸" msg="Add people & expenses to see who pays who" />
            ) : (
              <>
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
                          {p.isBachelor ? "Free ride 👑" : isSettled ? "All settled" : isOwed ? "Gets back" : "Owes"}
                        </div>
                      </div>
                      <div style={{
                        fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700,
                        color: p.isBachelor ? "#C9A84C" : isSettled ? "#9B8560" : isOwed ? "#1D7A4F" : "#C0392B"
                      }}>
                        {p.isBachelor ? "$0.00" : `$${Math.abs(bal).toFixed(2)}`}
                      </div>
                    </div>
                  );
                })}

                {/* Transactions */}
                {transactions.length > 0 && (
                  <>
                    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9B8560", margin: "20px 0 10px" }}>
                      Zelle these amounts
                    </div>
                    {transactions.map((t, i) => {
                      const from = people.find(p => p.id === t.from);
                      const to = people.find(p => p.id === t.to);
                      return (
                        <div key={i} style={{
                          display: "flex", alignItems: "center", gap: 10,
                          background: "#fff", borderRadius: 12, padding: "14px 16px",
                          marginBottom: 8, border: "1px solid rgba(201,168,76,0.2)"
                        }}>
                          <Avatar name={from?.name ?? "?"} size={34} />
                          <div style={{ flex: 1 }}>
                            <span style={{ fontSize: 14, fontWeight: 600 }}>{from?.name}</span>
                            <span style={{ fontSize: 13, color: "#9B8560" }}> pays </span>
                            <span style={{ fontSize: 14, fontWeight: 600 }}>{to?.name}</span>
                          </div>
                          <div style={{
                            fontFamily: "'Playfair Display', serif", fontSize: 17, fontWeight: 700,
                            color: "#1A1208"
                          }}>
                            ${t.amount.toFixed(2)}
                          </div>
                          <div style={{
                            background: "#1A1208", color: "#F0D48A",
                            fontSize: 11, fontWeight: 700, padding: "4px 10px",
                            borderRadius: 20, letterSpacing: "0.05em"
                          }}>ZELLE</div>
                        </div>
                      );
                    })}
                  </>
                )}

                {transactions.length === 0 && expenses.length > 0 && (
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
function Section({ title, sub, inline }) {
  if (inline) return null;
  return (
    <div style={{ marginBottom: 16 }}>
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

const inputStyle = {
  width: "100%", padding: "10px 14px",
  border: "1px solid rgba(201,168,76,0.3)", borderRadius: 8,
  fontFamily: "'DM Sans', sans-serif", fontSize: 14,
  color: "#1A1208", background: "#FDF8EE", outline: "none",
  boxSizing: "border-box",
};

const goldBtn = {
  background: "#C9A84C", color: "#1A1208",
  border: "none", borderRadius: 8,
  fontFamily: "'DM Sans', sans-serif", fontSize: 14,
  fontWeight: 700, padding: "10px 20px",
  cursor: "pointer", whiteSpace: "nowrap",
  transition: "background 0.15s",
};

const ghostBtn = {
  background: "transparent",
  border: "1px solid rgba(201,168,76,0.3)",
  borderRadius: 8, color: "#9B8560",
  fontFamily: "'DM Sans', sans-serif", fontSize: 12,
  fontWeight: 500, padding: "6px 12px",
  cursor: "pointer",
};
