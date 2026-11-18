import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import {
  getRemitos, getRemito, createRemito, updateRemito, deleteRemito,
  getUsers,
} from "../utils/api";
import { useToast } from "../utils/useToast";
import ProductSearchBar from "../components/ProductSearchBar";
import { printRemitoPDF } from "../utils/printDoc";
import api from "../utils/api";
const PRECIOS    = ["precio_1","precio_2","precio_3","precio_4","precio_5","costo"];
const PRECIO_LBL = {
  precio_1:"Precio #1", precio_2:"Precio #2", precio_3:"Precio #3",
  precio_4:"Precio #4", precio_5:"Precio #5", costo:"Precio Costo",
};

// Hook que carga los warehouses desde la API
function useWarehouses() {
  const [warehouses, setWarehouses] = useState([]);
  useEffect(() => {
    api.get("/warehouses")
      .then(({ data }) => setWarehouses(Array.isArray(data) ? data.map((w) => w.name || w) : []))
      .catch(() => {
        // Fallback si no existe el endpoint todavía
        setWarehouses(["Alfred","Saldo","Oficina ML","Camarin","Salon Teatro","Oficina","Tertulia","Past 280","Peron Lejos"]);
      });
  }, []);
  return warehouses;
}

export default function Remitos({ initialCreating = false }) {
  const { editId } = useParams() ?? {};
  const today      = () => new Date().toLocaleDateString("sv", { timeZone: "America/Argentina/Buenos_Aires" });
  const warehouses = useWarehouses();
  const [remitos,      setRemitos]      = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [selected,     setSelected]     = useState(null);
  const [creating,     setCreating]     = useState(initialCreating);

  useEffect(() => {
    if (editId || creating || initialCreating) {
      document.title = editId ? "Editar remito — Once" : "Nuevo remito — Once";
    } else {
      document.title = "Remitos — Once";
    }
  }, [editId, creating, initialCreating]);

  const [from,         setFrom]         = useState(today());
  const [to,           setTo]           = useState(today());
  const [appliedFrom,  setAppliedFrom]  = useState(today());
  const [appliedTo,    setAppliedTo]    = useState(today());
  const filterDirty = from !== appliedFrom || to !== appliedTo;

  // Form
  const [origen,     setOrigen]     = useState("");
  const [destino,    setDestino]    = useState("");
  const [priceType,  setPriceType]  = useState("precio_1");
  const [sinPrecios, setSinPrecios] = useState(false);

  // Cuando cargan los warehouses, inicializar origen/destino con los primeros valores reales
  useEffect(() => {
    if (warehouses.length > 0) {
      if (!origen) setOrigen(warehouses[0]);
      if (!destino) setDestino(warehouses[warehouses.length > 1 ? 1 : 0]);
    }
  }, [warehouses]);

  // Usuario destinatario
  const [userList,    setUserList]    = useState([]);
  const [userSel,     setUserSel]     = useState(null);

  // Items
  const [items,       setItems]       = useState([]);
  const [prodSel,     setProdSel]     = useState(null);
  const [itemQty,     setItemQty]     = useState("");
  const [itemPrice,   setItemPrice]   = useState("");
  const [itemDesc,    setItemDesc]    = useState("");
  const [saving,      setSaving]      = useState(false);
  const [deleteModal,    setDeleteModal]    = useState(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting,       setDeleting]       = useState(false);

  const qtyRef        = useRef(null);
  const priceRef      = useRef(null);
  const origenRef     = useRef(null);
  const destinoRef    = useRef(null);
  const userRef       = useRef(null);
  const priceTypeRef  = useRef(null);
  const prodSearchRef = useRef(null);

  const [focusedSection, setFocusedSection] = useState(null);

  const sectionFocusProps = (name) => ({
    onFocus: () => setFocusedSection(name),
    onBlur:  (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocusedSection(null); },
  });

  const { addToast, ToastContainer } = useToast();

  const loadAll = async (f = appliedFrom, t = appliedTo) => {
    setLoading(true);
    try { const { data } = await getRemitos(f, t); setRemitos(data); }
    catch { addToast("Error cargando remitos", "error"); }
    setLoading(false);
  };

  const applyFilter = () => {
    setAppliedFrom(from);
    setAppliedTo(to);
    loadAll(from, to);
  };

  useEffect(() => { loadAll(today(), today()); }, []);

  // Cargar remito existente cuando se abre en modo edición
  useEffect(() => {
    if (!editId) return;
    setCreating(true);
    getRemito(editId).then(({ data }) => {
      setOrigen(data.origen || "");
      setDestino(data.destino || "");
      setPriceType(data.price_type || "precio_1");
      if (data.recipient_user_id) setUserSel({ id: data.recipient_user_id, name: data.recipient_user_name });
      setItems((data.items || []).map((i) => ({
        product_id: i.product_id,
        code:       i.code || "",
        name:       i.name || "",
        description:i.name || "",
        quantity:   i.quantity,
        unit_price: Number(i.unit_price || 0),
      })));
    }).catch(() => addToast("Error cargando remito", "error"));
  }, [editId]);

  useEffect(() => {
    getUsers().then(({ data }) => setUserList(Array.isArray(data) ? data : [])).catch(() => {});
  }, []);

  // Auto-foco al abrir el formulario nuevo
  useEffect(() => {
    if (creating && !editId) {
      const t = setTimeout(() => origenRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [creating, editId]);

  const selectUser = (u) => {
    setUserSel(u);
    setTimeout(() => priceTypeRef.current?.focus(), 80);
  };

  const scrollWarehouseIntoView = (containerRef, idx) => {
    const el = containerRef.current?.children[idx];
    if (el) el.scrollIntoView({ block: "nearest" });
  };

  const handleOrigenKeyDown = (e) => {
    const idx = warehouses.indexOf(origen);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = Math.min(idx + 1, warehouses.length - 1);
      setOrigen(warehouses[next]);
      setTimeout(() => scrollWarehouseIntoView(origenRef, next), 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.max(idx - 1, 0);
      setOrigen(warehouses[next]);
      setTimeout(() => scrollWarehouseIntoView(origenRef, next), 0);
    } else if (e.key === "Enter") { e.preventDefault(); destinoRef.current?.focus(); }
  };

  const handleDestinoKeyDown = (e) => {
    const idx = warehouses.indexOf(destino);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = Math.min(idx + 1, warehouses.length - 1);
      setDestino(warehouses[next]);
      setTimeout(() => scrollWarehouseIntoView(destinoRef, next), 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.max(idx - 1, 0);
      setDestino(warehouses[next]);
      setTimeout(() => scrollWarehouseIntoView(destinoRef, next), 0);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (userSel) priceTypeRef.current?.focus();
      else userRef.current?.focus();
    }
  };

  const handlePrecioKeyDown = (e) => {
    const idx = PRECIOS.indexOf(priceType);
    if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); setPriceType(PRECIOS[Math.min(idx + 1, PRECIOS.length - 1)]); }
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); setPriceType(PRECIOS[Math.max(idx - 1, 0)]); }
    else if (e.key === "Enter") { e.preventDefault(); prodSearchRef.current?.focus(); }
  };

  const [searchActive, setSearchActive] = useState(false);

  const handleProdSelect = ({ product, price }) => {
    setProdSel(product);
    setSearchActive(false);
    setItemDesc(product.name);
    setItemPrice(price > 0 ? String(price) : "");
    setTimeout(() => qtyRef.current?.focus(), 50);
  };

  useEffect(() => {
    if (prodSel) {
      const prices = prodSel?.prices || prodSel?.product_prices || [];
      const found  = prices.find((p) => p.price_type === priceType);
      setItemPrice(found ? String(Math.ceil(Number(found.price) * 100) / 100) : "");
    }
  }, [priceType, prodSel]);

  const confirmItem = () => {
    if (!prodSel)                        { addToast("Seleccioná un producto", "error"); return; }
    if (!itemQty || Number(itemQty) <= 0){ addToast("Ingresá cantidad válida", "error"); return; }
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.product_id === prodSel.id);
      if (idx >= 0) {
        return prev.map((it, i) => i === idx ? { ...it, quantity: Number(it.quantity) + Number(itemQty) } : it);
      }
      return [...prev, {
        product_id: prodSel.id,
        code:       prodSel.code || "",
        name:       prodSel.name,
        description:itemDesc || prodSel.name,
        quantity:   Number(itemQty),
        unit_price: Number(itemPrice) || 0,
      }];
    });
    setProdSel(null);
    setItemQty(""); setItemPrice(""); setItemDesc("");
    setTimeout(() => prodSearchRef.current?.focus(), 50);
  };

  const handleQtyKeyDown = (e) => { if (e.key === "Enter") { e.preventDefault(); priceRef.current?.focus(); } };
  const removeItem = (i) => setItems((prev) => prev.filter((_,idx) => idx !== i));
  const total = items.reduce((a, it) => a + it.quantity * it.unit_price, 0);

  const handleCreate = async () => {
    if (!origen || !destino)   { addToast("Seleccioná origen y destino", "error"); return; }
    if (items.length === 0)    { addToast("Agregá al menos un producto", "error"); return; }
    setSaving(true);
    const payload = {
      origen, destino,
      recipient_user_id: userSel?.id || null,
      price_type:        priceType,
      items: items.map(({ product_id, quantity, unit_price }) => ({ product_id, quantity, unit_price })),
    };
    try {
      if (editId) {
        const { data: updatedRemito } = await updateRemito(editId, payload);
        addToast("Remito actualizado", "success");
        window.opener?.location.reload();
        if (confirm("¿Querés imprimir el remito?")) {
          const remitoPrint = { ...updatedRemito, origen, destino, customer_name: userSel?.name || null, items };
          printRemitoPDF(remitoPrint, sinPrecios);
        }
        setTimeout(() => window.close(), 300);
        return;
      }
      const { data: newRemito } = await createRemito({ ...payload, user_id: null });
      addToast("Remito creado", "success");
      if (initialCreating) {
        window.opener?.location.reload();
        const remitoPrint = { ...newRemito, origen, destino, customer_name: userSel?.name || null, items };
        if (confirm("¿Querés imprimir el remito?")) { printRemitoPDF(remitoPrint, sinPrecios); }
        setTimeout(() => window.close(), 300);
        return;
      }
      setCreating(false); resetForm(); loadAll();
      const remitoPrint = { ...newRemito, origen, destino, customer_name: userSel?.name || null, items };
      if (confirm("¿Querés imprimir el remito ahora?")) { printRemitoPDF(remitoPrint, sinPrecios); }
    } catch { addToast(editId ? "Error actualizando remito" : "Error creando remito", "error"); }
    setSaving(false);
  };

  const resetForm = () => {
    setOrigen(warehouses[0] || ""); setDestino(warehouses[warehouses.length > 1 ? 1 : 0] || "");
    setPriceType("precio_1");
    setSinPrecios(false); setUserSel(null); setItems([]);
    setProdSel(null); setItemQty(""); setItemPrice(""); setItemDesc("");
  };

  const handleDelete = (id) => { setDeleteModal(id); setDeletePassword(""); };
  const confirmDelete = async () => {
    if (!deletePassword.trim()) return;
    setDeleting(true);
    try {
      await deleteRemito(deleteModal, deletePassword);
      addToast("Eliminado", "success");
      setDeleteModal(null); setDeletePassword("");
      loadAll(appliedFrom, appliedTo);
    } catch (err) { addToast(err?.response?.data?.message || "Clave incorrecta", "error"); }
    finally { setDeleting(false); }
  };

  const openDetail = async (id) => {
    try { const { data } = await getRemito(id); setSelected(data); }
    catch { addToast("Error cargando", "error"); }
  };

  // ─────────────────────────────────────────
  return (
    <>
      <ToastContainer />

      {deleteModal && (
        <div className="modal-overlay" onClick={() => { setDeleteModal(null); setDeletePassword(""); }}>
          <div className="modal" style={{ maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Confirmar eliminación</span>
              <button className="modal-close" onClick={() => { setDeleteModal(null); setDeletePassword(""); }}>✕</button>
            </div>
            <p style={{ fontSize: 13, color: "var(--text-dim)", marginBottom: 16 }}>
              Esta acción revierte el stock. Ingresá la clave para continuar.
            </p>
            <div className="input-label">Clave de eliminación</div>
            <input
              className="input"
              type="password"
              placeholder="Clave..."
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && confirmDelete()}
              autoFocus
            />
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button className="btn btn-danger" onClick={confirmDelete} disabled={deleting || !deletePassword.trim()}>
                {deleting ? "Eliminando..." : "Eliminar"}
              </button>
              <button className="btn btn-ghost" onClick={() => { setDeleteModal(null); setDeletePassword(""); }}>Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {!creating ? (
        /* ── LISTADO ── */
        <>
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:24, flexWrap:"wrap" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <label style={{ fontSize:12, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.06em" }}>Desde</label>
              <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)}
                style={{ fontSize:13, padding:"6px 10px", width:150 }} />
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <label style={{ fontSize:12, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.06em" }}>Hasta</label>
              <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)}
                style={{ fontSize:13, padding:"6px 10px", width:150 }} />
            </div>
            {filterDirty && (
              <button className="btn btn-primary btn-sm" onClick={applyFilter}>Filtrar</button>
            )}
            <div style={{ marginLeft:"auto" }}>
              <button className="btn btn-primary" style={{ fontSize:15, padding:"10px 22px" }}
                onClick={() => window.open("/remitos/nuevo", "_blank")}>
                + Nuevo remito interno
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span className="card-title">Remitos Internos</span>
              <span className="badge badge-info">{remitos.length}</span>
            </div>
            {loading ? <div className="empty">Cargando...</div> : remitos.length === 0 ? (
              <div className="empty">No hay remitos</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>#</th><th>Origen</th><th>Destino</th><th>Vendedor</th><th>Items</th><th>Fecha</th><th></th></tr>
                  </thead>
                  <tbody>
                    {remitos.map((r) => (
                      <tr key={r.id}>
                        <td style={{ fontFamily:"var(--font-mono)", fontSize:13, fontWeight:600 }}>#{r.remito_numero ?? "—"}</td>
                        <td style={{ fontSize:14, color:"var(--accent)", fontFamily:"var(--font-mono)", fontWeight:600 }}>{r.origen || "—"}</td>
                        <td style={{ fontSize:14, color:"var(--info)",   fontFamily:"var(--font-mono)", fontWeight:600 }}>{r.destino || "—"}</td>
                        <td style={{ fontSize:13, color:"var(--text-muted)" }}>{r.recipient_user_name || "—"}</td>
                        <td style={{ fontFamily:"var(--font-mono)", fontSize:13 }}>{r.items?.length ?? "—"}</td>
                        <td style={{ fontSize:13, color:"var(--text-muted)" }}>
                          {r.created_at ? new Date(r.created_at).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" }) : "—"}
                        </td>
                        <td>
                          <div style={{ display:"flex", gap:6 }}>
                            <button className="btn btn-ghost btn-sm" onClick={() => openDetail(r.id)}>Ver</button>
                            <button className="btn btn-ghost btn-sm" title="Editar"
                              onClick={() => window.open(`/remitos/editar/${r.id}`, "_blank", "width=1440,height=900,noopener")}>
                              ✏️
                            </button>
                            <button className="btn btn-ghost btn-sm" title="Imprimir"
                              style={{ fontSize:15 }}
                              onClick={async () => {
                                try {
                                  const { data } = await getRemito(r.id);
                                  printRemitoPDF(data);
                                } catch { addToast("Error cargando remito", "error"); }
                              }}>
                              🖨️
                            </button>
                            <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(r.id)}>🗑️</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── MODAL DETALLE ── */}
          {selected && (
            <div className="modal-overlay" onClick={() => setSelected(null)}>
              <div className="modal" style={{ maxWidth:580 }} onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <span className="modal-title">
                    🚚 {selected.origen || "—"} → {selected.destino || "—"}
                  </span>
                  <button className="modal-close" onClick={() => setSelected(null)}>✕</button>
                </div>

                {/* Meta */}
                <div style={{ display:"flex", gap:12, marginBottom:14, flexWrap:"wrap" }}>
                  <span style={{ fontSize:12, color:"var(--text-dim)" }}>
                    {selected.created_at ? new Date(selected.created_at).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" }) : "—"}
                  </span>
                  {selected.recipient_user_name && (
                    <span style={{ fontSize:13, color:"var(--text-muted)" }}>Vendedor: {selected.recipient_user_name}</span>
                  )}
                  {selected.vendedor && (
                    <span style={{ fontSize:13, color:"var(--text-muted)" }}>Vendedor: {selected.vendedor}</span>
                  )}
                </div>

                {/* Items */}
                {selected.items?.length > 0 ? (
                  <div style={{ border:"1px solid var(--border)", borderRadius:6, overflow:"hidden", marginBottom:16 }}>
                    <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                      <thead>
                        <tr style={{ background:"var(--bg3)", borderBottom:"2px solid var(--border)" }}>
                          {["Código","Descripción","Cant.","P. Unit.","Total"].map((h,i) => (
                            <th key={h} style={{ padding:"7px 8px", fontFamily:"var(--font-mono)", fontSize:10, letterSpacing:"0.07em", textTransform:"uppercase", color:"var(--text-dim)", textAlign: i>1?"right":"left" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(selected.items||[]).map((it, i) => (
                          <tr key={i} style={{ borderBottom:"1px solid var(--border)" }}>
                            <td style={{ padding:"7px 8px", fontFamily:"var(--font-mono)", fontSize:11, color:"var(--accent)" }}>{it.code || "—"}</td>
                            <td style={{ padding:"7px 8px", fontSize:13 }}>{it.name || it.description || "—"}</td>
                            <td style={{ padding:"7px 8px", fontFamily:"var(--font-mono)", fontSize:13, textAlign:"right" }}>{it.quantity}</td>
                            <td style={{ padding:"7px 8px", fontFamily:"var(--font-mono)", fontSize:13, textAlign:"right", color:"var(--text-muted)" }}>
                              ${Number(it.unit_price||0).toLocaleString("es-AR",{minimumFractionDigits:2})}
                            </td>
                            <td style={{ padding:"7px 8px", fontFamily:"var(--font-mono)", fontSize:13, fontWeight:700, textAlign:"right", color:"var(--accent)" }}>
                              ${(it.quantity*Number(it.unit_price||0)).toLocaleString("es-AR",{minimumFractionDigits:2})}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr style={{ background:"var(--bg3)", borderTop:"2px solid var(--border)" }}>
                          <td colSpan={4} style={{ padding:"8px 8px", fontFamily:"var(--font-mono)", fontSize:11, color:"var(--text-muted)", textTransform:"uppercase", textAlign:"right" }}>Total</td>
                          <td style={{ padding:"8px 8px", fontFamily:"var(--font-mono)", fontSize:15, fontWeight:800, color:"var(--accent)", textAlign:"right" }}>
                            ${(selected.items||[]).reduce((a,i)=>a+i.quantity*Number(i.unit_price||0),0).toLocaleString("es-AR",{minimumFractionDigits:2})}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ) : <div className="empty" style={{ marginBottom:16 }}>Sin items</div>}

                {/* Botones del modal */}
                <div style={{ display:"flex", gap:8 }}>
                  <button className="btn btn-ghost" style={{ flex:1 }}
                    onClick={() => printRemitoPDF(selected, false)}>
                    🖨️ Imprimir con precios
                  </button>
                  <button className="btn btn-ghost" style={{ flex:1 }}
                    onClick={() => printRemitoPDF(selected, true)}>
                    🖨️ Imprimir sin precios
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        /* ── NUEVO REMITO ── */
        <div style={{ display:"flex", height:"calc(100vh - 56px)", margin:"-28px", overflow:"hidden" }}>

          {/* ── Columna izquierda ── */}
          <div style={{ width:300, flexShrink:0, borderRight:"1px solid var(--border)", display:"flex", flexDirection:"column", background:"var(--bg2)", overflow:"hidden" }}>

            {/* Origen / Destino */}
            <div style={{ padding:"20px 18px 16px", borderBottom:"1px solid var(--border)", flexShrink:0 }}>
              <div style={{ fontFamily:"var(--font-mono)", fontSize:11, fontWeight:700, color:"var(--accent)", letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:14 }}>
                {editId ? "Editar Remito Interno" : "Nuevo Remito Interno"}
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                <div>
                  <div style={{ fontSize:11, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8, display:"flex", justifyContent:"space-between" }}>
                    <span>Origen</span>
                    {focusedSection==="origen" && <span style={{ fontSize:9, color:"var(--accent)" }}>↑↓ · Enter→</span>}
                  </div>
                  <div
                    ref={origenRef}
                    tabIndex={0}
                    onKeyDown={handleOrigenKeyDown}
                    {...sectionFocusProps("origen")}
                    style={{ border:`1px solid ${focusedSection==="origen"?"var(--accent)":"var(--border)"}`, borderRadius:6, overflow:"hidden", background:"var(--bg3)", maxHeight:160, overflowY:"auto", outline:"none", transition:"border-color 0.15s" }}>
                    {warehouses.map((w, idx) => (
                      <div key={`origen-${idx}`} onClick={() => setOrigen(w)}
                        style={{ padding:"7px 10px", fontSize:13, cursor:"pointer",
                          background: origen===w ? "var(--accent-dim)" : "transparent",
                          color:      origen===w ? "var(--accent)"     : "var(--text-muted)",
                          borderLeft: `3px solid ${origen===w ? "var(--accent)" : "transparent"}`,
                          borderBottom:"1px solid var(--border)",
                          fontWeight: origen===w ? 700 : 400,
                        }}>
                        {w}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize:11, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8, display:"flex", justifyContent:"space-between" }}>
                    <span>Destino</span>
                    {focusedSection==="destino" && <span style={{ fontSize:9, color:"var(--info)" }}>↑↓ · Enter→</span>}
                  </div>
                  <div
                    ref={destinoRef}
                    tabIndex={0}
                    onKeyDown={handleDestinoKeyDown}
                    {...sectionFocusProps("destino")}
                    style={{ border:`1px solid ${focusedSection==="destino"?"var(--info)":"var(--border)"}`, borderRadius:6, overflow:"hidden", background:"var(--bg3)", maxHeight:160, overflowY:"auto", outline:"none", transition:"border-color 0.15s" }}>
                    {warehouses.map((w, idx) => (
                      <div key={`destino-${idx}`} onClick={() => setDestino(w)}
                        style={{ padding:"7px 10px", fontSize:13, cursor:"pointer",
                          background: destino===w ? "var(--info-dim)"  : "transparent",
                          color:      destino===w ? "var(--info)"      : "var(--text-muted)",
                          borderLeft: `3px solid ${destino===w ? "var(--info)" : "transparent"}`,
                          borderBottom:"1px solid var(--border)",
                          fontWeight: destino===w ? 700 : 400,
                        }}>
                        {w}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Cliente + Precio */}
            <div style={{ flex:1, overflowY:"auto", padding:"16px 18px", borderBottom:"1px solid var(--border)" }}>
              {/* Usuario vendedor */}
              <div style={{ marginBottom:16 }}>
                <div style={{ fontSize:11, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8 }}>Vendedor (opcional)</div>
                {userSel ? (
                  <div style={{ background:"var(--accent-dim)", border:"1px solid var(--accent)", borderRadius:6, padding:"10px 12px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                    <span style={{ fontSize:13, color:"var(--accent)", fontWeight:600 }}>{userSel.name}</span>
                    <button onClick={() => setUserSel(null)} style={{ background:"none", border:"none", color:"var(--accent)", cursor:"pointer", fontSize:16 }}>✕</button>
                  </div>
                ) : (
                  <select ref={userRef} className="select" style={{ fontSize:13 }}
                    value=""
                    onChange={(e) => {
                      const u = userList.find((x) => x.id === e.target.value);
                      if (u) selectUser(u);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") { e.preventDefault(); priceTypeRef.current?.focus(); }
                    }}>
                    <option value="">— seleccionar —</option>
                    {userList.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                )}
              </div>

              {/* Tipo precio */}
              <div>
                <div style={{ fontSize:11, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8, display:"flex", justifyContent:"space-between" }}>
                  <span>Precio</span>
                  {focusedSection==="precio" && <span style={{ fontSize:9, color:"var(--accent)" }}>←→ · Enter→</span>}
                </div>
                <div ref={priceTypeRef} tabIndex={0} onKeyDown={handlePrecioKeyDown}
                  {...sectionFocusProps("precio")}
                  style={{ display:"flex", flexWrap:"wrap", gap:6, outline:"none", padding:2 }}>
                  {PRECIOS.map((p) => (
                    <button key={p} onClick={() => setPriceType(p)}
                      style={{ padding:"5px 11px", fontSize:12, cursor:"pointer", borderRadius:20,
                        border:`1.5px solid ${priceType===p ? "var(--accent)" : "var(--border)"}`,
                        background: priceType===p ? "var(--accent-dim)" : "var(--bg3)",
                        color:      priceType===p ? "var(--accent)"     : "var(--text-muted)",
                        fontWeight: priceType===p ? 700 : 400,
                        fontFamily:"var(--font-mono)",
                        transition:"all 0.12s",
                      }}>
                      {PRECIO_LBL[p]}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display:"flex", alignItems:"center", gap:10, marginTop:14 }}>
                <input type="checkbox" id="sinp" checked={sinPrecios} onChange={(e) => setSinPrecios(e.target.checked)} style={{ accentColor:"var(--accent)", width:16, height:16 }} />
                <label htmlFor="sinp" style={{ fontSize:13, color:"var(--text-muted)", cursor:"pointer" }}>Imprimir sin precios</label>
              </div>
            </div>

            {/* Botones */}
            <div style={{ padding:"16px 18px", display:"flex", flexDirection:"column", gap:10, flexShrink:0 }}>
              <button className="btn btn-primary" onClick={handleCreate} disabled={saving}
                style={{ width:"100%", fontSize:14, padding:"12px" }}>
                {saving ? "Guardando..." : editId ? "✓ Guardar cambios" : "✓ Cerrar remito"}
              </button>
              <button className="btn btn-ghost" onClick={() => { if (initialCreating || editId) { window.close(); return; } setCreating(false); resetForm(); }}
                style={{ width:"100%", fontSize:14 }}>
                Cancelar
              </button>
            </div>
          </div>

          {/* ── Panel central: items ── */}
          <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden", background:"var(--bg)" }}>

            {/* Resumen */}
            <div style={{ padding:"14px 28px", borderBottom:"1px solid var(--border)", background:"var(--bg2)", flexShrink:0, display:"flex", alignItems:"center", gap:16 }}>
              <span style={{ fontFamily:"var(--font-mono)", fontSize:15, fontWeight:700, color:"var(--accent)" }}>{origen}</span>
              <span style={{ color:"var(--text-dim)", fontSize:18 }}>→</span>
              <span style={{ fontFamily:"var(--font-mono)", fontSize:15, fontWeight:700, color:"var(--info)" }}>{destino}</span>
              {userSel && <span style={{ fontSize:13, color:"var(--text-muted)", marginLeft:16 }}>Vendedor: {userSel.name}</span>}
              <span style={{ marginLeft:"auto", fontSize:13, fontFamily:"var(--font-mono)", color:"var(--text-dim)" }}>{PRECIO_LBL[priceType]}</span>
            </div>

            {/* Lista items */}
            <div style={{ flex:1, overflowY:"auto", padding:"24px 28px" }}>
              {items.length === 0 ? (
                <div style={{ height:"100%", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", color:"var(--text-dim)", gap:14 }}>
                  <span style={{ fontSize:52 }}>📦</span>
                  <span style={{ fontFamily:"var(--font-mono)", fontSize:13 }}>Buscá un producto abajo para agregar</span>
                </div>
              ) : (
                <>
                  <div style={{ display:"grid", gridTemplateColumns:"90px 1fr 80px 120px 36px", gap:12, padding:"0 0 10px", borderBottom:"2px solid var(--border)", marginBottom:4 }}>
                    {["Código","Descripción","Cant.",sinPrecios?"":"Total",""].map((h) => (
                      <div key={h} style={{ fontSize:11, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em" }}>{h}</div>
                    ))}
                  </div>
                  {items.map((it, i) => (
                    <div key={i} style={{ display:"grid", gridTemplateColumns:"90px 1fr 80px 120px 36px", gap:12, padding:"13px 0", borderBottom:"1px solid var(--border)", alignItems:"center" }}>
                      <span style={{ fontFamily:"var(--font-mono)", fontSize:13, color:"var(--accent)" }}>{it.code || "—"}</span>
                      <span style={{ fontSize:14 }}>{it.description || it.name}</span>
                      <span style={{ fontFamily:"var(--font-mono)", fontSize:13, color:"var(--text-muted)", textAlign:"right" }}>×{it.quantity}</span>
                      <span style={{ fontFamily:"var(--font-mono)", fontSize:15, fontWeight:700, color: sinPrecios ? "var(--text-dim)" : "var(--accent)", textAlign:"right" }}>
                        {sinPrecios ? "—" : `$${(it.quantity * it.unit_price).toLocaleString("es-AR")}`}
                      </span>
                      <button onClick={() => removeItem(i)} style={{ background:"none", border:"none", color:"var(--danger)", cursor:"pointer", fontSize:18 }}>✕</button>
                    </div>
                  ))}
                  {!sinPrecios && (
                    <div style={{ display:"flex", justifyContent:"flex-end", marginTop:24, paddingTop:16, borderTop:"2px solid var(--border)" }}>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontSize:12, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:6 }}>Total</div>
                        <div style={{ fontSize:32, fontFamily:"var(--font-mono)", fontWeight:800, color:"var(--accent)" }}>
                          ${total.toLocaleString("es-AR")}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* ── Barra inferior ── */}
            <div style={{ borderTop:"2px solid var(--border)", background:"var(--bg2)", padding:"14px 28px 16px", flexShrink:0 }}>
              {prodSel && (
                <div style={{ marginBottom:10, padding:"9px 14px", background:"var(--accent-dim)", border:"1px solid var(--accent)", borderRadius:6, display:"flex", alignItems:"center", gap:12 }}>
                  <span style={{ fontFamily:"var(--font-mono)", fontSize:13, color:"var(--accent)", fontWeight:700 }}>{prodSel.code}</span>
                  <span style={{ fontSize:14, color:"var(--text)", flex:1, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{prodSel.name}</span>
                  {!sinPrecios && (
                    <span style={{ fontFamily:"var(--font-mono)", fontSize:13, color:"var(--accent)", fontWeight:700, flexShrink:0 }}>
                      ${Number(itemPrice||0).toLocaleString("es-AR")}
                    </span>
                  )}
                  <span style={{ fontSize:12, color:"var(--text-dim)", flexShrink:0 }}>← ingresá cantidad</span>
                </div>
              )}

              <div style={{ display:"flex", gap:10, alignItems:"center", marginBottom:10 }}>
                <div style={{ fontSize:11, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em", whiteSpace:"nowrap" }}>Descripción:</div>
                <input className="input" style={{ flex:1, fontSize:14, height:36 }}
                  placeholder="Presione Enter si no modifica"
                  value={itemDesc} onChange={(e) => setItemDesc(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") confirmItem(); }} />
              </div>

              <div style={{ display:"flex", gap:10, alignItems:"flex-end" }}>
                <div style={{ flex:2, minWidth:0 }}>
                  <div style={{ fontSize:11, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>Código o descripción</div>
                  <ProductSearchBar ref={prodSearchRef} priceType={priceType} onSelect={handleProdSelect} onSearchFocus={() => setSearchActive(true)} autoFocus={!prodSel} dropUp />
                </div>
                <div style={{ flex:"0 0 110px" }}>
                  <div style={{ fontSize:11, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>Cantidad</div>
                  <input ref={qtyRef} className="input"
                    style={{ height:40, fontSize:16, fontFamily:"var(--font-mono)", textAlign:"center", width:"100%" }}
                    placeholder="0" value={itemQty}
                    onChange={(e) => setItemQty(e.target.value)}
                    onKeyDown={handleQtyKeyDown} />
                </div>
                <div style={{ flex:"0 0 130px" }}>
                  <div style={{ fontSize:11, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>
                    {PRECIO_LBL[priceType]}
                  </div>
                  <input ref={priceRef} className="input"
                    style={{ height:40, fontSize:16, fontFamily:"var(--font-mono)", color:"var(--accent)", fontWeight:700, width:"100%" }}
                    placeholder="0.00" value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); confirmItem(); } }} />
                </div>
                <button className="btn btn-primary" onClick={confirmItem}
                  style={{ height:40, fontSize:14, padding:"0 20px", flexShrink:0 }}>
                  + Agregar
                </button>
              </div>

              {/* Stock por depósito del producto seleccionado */}
              {prodSel && !searchActive && (() => {
                const stockRows = (prodSel.stock || []).filter((s) => s.warehouse_name);
                if (!stockRows.length) return null;
                return (
                  <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginTop:8, padding:"7px 10px", background:"var(--bg3)", border:"1px solid var(--border)", borderRadius:7 }}>
                    <span style={{ fontSize:10, fontFamily:"var(--font-mono)", color:"var(--text-dim)", textTransform:"uppercase", letterSpacing:"0.06em", alignSelf:"center", marginRight:4 }}>
                      Stock:
                    </span>
                    {stockRows.map((s) => {
                      const qty = Number(s.quantity) || 0;
                      const pos = qty > 0;
                      return (
                        <span key={s.warehouse_id} style={{
                          display:"inline-flex", alignItems:"center", gap:5,
                          padding:"2px 10px", borderRadius:5, fontSize:12,
                          border:`1px solid ${pos ? "var(--accent)" : "var(--border)"}`,
                          background: pos ? "var(--accent-dim)" : "var(--bg2)",
                          fontFamily:"var(--font-mono)",
                        }}>
                          <span style={{ fontSize:11, color:"var(--text-muted)" }}>{s.warehouse_name}</span>
                          <span style={{ fontWeight:700, color: pos ? "var(--accent)" : "var(--text-dim)" }}>{qty}</span>
                        </span>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

