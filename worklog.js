import React, { useState, useEffect, useRef, useMemo } from 'react';
import { toast } from '../center/shell/toast.js';
import { FONTS, loadFontId, saveFontId } from '../center/shell/prefs.js';
import { FONT_KEY } from '../center/shell/config.js';
import BookingDialog from '../venue/BookingDialog.jsx';
import { makeColorOf } from '../venue/utils.js';   // 場地預約的「新增預約」視窗（直接共用）
import { AlertCircle, AlertTriangle, Bell, ChevronDown, ChevronRight, ChevronUp, Copy, GripVertical, Lock, MoreVertical, Pause, Pencil, Play, Plus, RotateCcw, Search, Trash2, Undo2, Users, X } from 'lucide-react';

const WD = ["日", "一", "二", "三", "四", "五", "六"];
// 文字大小按鈕：單一按鈕，顯示目前大小（A-／A／A+），點一下換下一種
const FONT_LABEL = { sm: "A-", md: "A", lg: "A+" };
const FONT_NAME = { sm: "小字", md: "標準", lg: "大字" };
// 文字大小：全站共用 tbc_fontsize（sm/md/lg）。沒有新設定時，讀舊的 tbcWorkFont（m→md、l→lg）一次當預設
const loadWorkFont = () => {
    try {
        const cur = localStorage.getItem(FONT_KEY);
        if (FONTS.some((f) => f.id === cur)) return cur;
        const old = localStorage.getItem("tbcWorkFont");
        if (old === "l") return "lg";
        if (old === "m") return "md";
    } catch (e) {
    }
    return loadFontId([]);
};
const RED = "!text-red-600 [&_*]:!text-red-600";
const LISTED_ROLES = ["pastor", "admin_staff"];
const COLS = [
    // w / min 可以是「隨文字大小變化」的函式，這樣文字放大時欄位會跟著變寬，不會折行
    { id: "title", label: "工作摘要", locked: true, sortable: true, w: "minmax(200px,2.4fr)", min: 240, floor: 200 },
    { id: "who", label: "派工", sortable: true, w: (fs) => `${Math.ceil(fs * 4 + 22)}px`, min: (fs) => Math.ceil(fs * 4 + 22) },
    { id: "doer", label: "執行", sortable: true, w: (fs) => `${Math.ceil(fs * 4 + 22)}px`, min: (fs) => Math.ceil(fs * 4 + 22) },
    { id: "status", label: "狀態", sortable: true, w: (fs) => `${Math.ceil(fs * 0.85 * 4 + 100)}px`, min: (fs) => Math.ceil(fs * 0.85 * 4 + 100) },
    { id: "date", label: "日期", sortable: true, w: (fs, o) => `${dateColW(fs, o)}px`, min: (fs, o) => dateColW(fs, o) },
    { id: "time", label: "時間", w: (fs) => `${Math.ceil(fs * 7.4 + 28)}px`, min: (fs) => Math.ceil(fs * 7.4 + 28) },
    { id: "hours", label: "工時", sortable: true, w: (fs) => `${Math.ceil(fs * 4.8 + 24)}px`, min: (fs) => Math.ceil(fs * 4.8 + 24) },
    { id: "priority", label: "優先順序", sortable: true, w: (fs) => `${Math.ceil(fs * 0.85 * 4 + 52)}px`, min: (fs) => Math.ceil(fs * 0.85 * 4 + 52) },
    { id: "note", label: "備註", w: "minmax(100px,1.5fr)", min: 120, floor: 100 },
    { id: "venue", label: "場地", w: (fs) => `${Math.ceil(fs * 8 + 24)}px`, min: (fs) => Math.ceil(fs * 8 + 24) }
];
const dateColW = (fs, o) => Math.ceil(fs * (o && o.dateMulti ? 7 : 2.8) + 26);
const TZ = "Asia/Taipei";
const getNow = () => {
    const s = new Intl.DateTimeFormat("sv-SE", {
        timeZone: TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).format(new Date());
    return { date: s.slice(0, 10), time: s.slice(11, 16) };
};
const parseD = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
};
const fmtD = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (s, n) => fmtD(parseD(s) + n * 864e5);
const diffDays = (a, b) => Math.round((parseD(a) - parseD(b)) / 864e5);
const dowOf = (s) => new Date(parseD(s)).getUTCDay();
const mondayOf = (s) => addDays(s, -((dowOf(s) + 6) % 7));
const mdLabel = (s) => {
    const [, m, d] = s.split("-").map(Number);
    return `${m}/${d}`;
};
const dateLabel = (s, today) => {
    const k = diffDays(s, today);
    const tag = k === 0 ? "今天" : k === 1 ? "明天" : k === -1 ? "昨天" : "";
    return { text: `${mdLabel(s)}（${WD[dowOf(s)]}）`, tag };
};
const CycleIcon = ({ size = 18, className = "" }) => (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
        <path d="M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
        <path d="M8 16H3v5" />
    </svg>
);
const hhmm = (t) => t ? String(t).slice(0, 5) : "";
const hoursNum = (it) => {
    if (!it.start_time || !it.end_time || it.start_date !== it.end_date) return null;
    const [h1, m1] = hhmm(it.start_time).split(":").map(Number);
    const [h2, m2] = hhmm(it.end_time).split(":").map(Number);
    const mins = h2 * 60 + m2 - (h1 * 60 + m1);
    return mins > 0 ? mins / 60 : null;
};
const hoursOf = (it) => {
    if (!it.start_time || !it.end_time || it.start_date !== it.end_date) return null;
    const [h1, m1] = hhmm(it.start_time).split(":").map(Number);
    const [h2, m2] = hhmm(it.end_time).split(":").map(Number);
    const mins = h2 * 60 + m2 - (h1 * 60 + m1);
    if (mins <= 0) return null;
    return `${Math.round(mins / 60 * 100) / 100} 小時`;
};
const PRIORITY_RANK = { urgent: 0, normal: 1, routine: 2 };
const PRIORITY_LABEL = { routine: "例行", normal: "普通", urgent: "緊急" };
const PRIORITY_TONE = { routine: "bg-violet-50 border-violet-100 text-violet-600", normal: "bg-slate-50 border-slate-200 text-slate-500", urgent: "bg-red-50 border-red-100 text-red-600" };
const PRIORITY_NEXT = { routine: "normal", normal: "urgent", urgent: "routine" };
const friendlyError = (e) => {
    const m = String(e && e.message || e || "");
    const map = [
        ["not your routine item", "只有本人可以修改自己的工作"],
        ["not your item", "只有派工者可以修改，執行者只能改狀態"],
        ["nothing to confirm", "已經不是「待確認」狀態"],
        ["nothing to return", "已經不是「待確認」狀態"],
        ["assignee is not allowed", "執行者必須是有權限的同工"],
        ["cannot complete", "工作已完成、跳過或取消，不能再按完成"],
        ["cannot skip", "只有「週期自動產生、尚未完成」的工作可以跳過"],
        ["overdue items cannot be moved", "逾期工作置頂，無法調整位置"],
        ["item not in your list", "不在你的清單裡"],
        ["item not found or canceled", "工作已取消或不存在"],
        ["more than one member record", "共用帳號，洽行政辦公室"],
        ["no member record", "查無資料"],
        ["no permission", "權限不足"],
        ["permission denied", "權限不足"],
        ["dates are required", "日期必填"],
        ["weekly rule needs", "選一個星期"],
        ["monthly rule needs", "選日期，或勾選「每月最後一天」"],
        ["until date is before", "結束日不能早於開始日"],
        ["not your recurring rule", "權限不足"],
        ["violates check constraint", "規則不符（例如工作摘要空白、結束日期早於開始日期）"]
    ];
    for (const [k, v] of map) if (m.includes(k)) return v;
    return m || "發生未知錯誤";
};
const ruleSummary = (r) => {
    if (r.freq === "weekly") return "每週 " + [...r.week_days || []].sort((a, b) => a - b).map((n) => WD[n % 7]).join("、") + (r.skip_weeks && r.skip_weeks.length ? "（暫停第" + [...r.skip_weeks].sort((a, b) => a - b).join("、") + "週）" : "");
    const parts = [];
    if (r.month_day) parts.push(`${r.month_day} 號`);
    if (r.month_last_day) parts.push("最後一天");
    return "每月 " + parts.join("、");
};
const PersonTag = ({ person, strong }) => (
    <span
        className={`truncate max-w-full ${strong ? "font-bold text-slate-900" : "text-slate-700"}`}
    >
        {person && person.name || "（未知）"}
    </span>
);
const DUR_PRESETS = [[15, "15分"], [30, "30分"], [45, "45分"], [60, "1小時"], [90, "1.5小時"]];
const toMin = (t) => {
    if (!t) return null;
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
};
const fromMin = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
const hoursText = (min) => String(Math.round(min / 60 * 100) / 100);
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
const timeProblem = (s, e, sameDay) => {
    if (s && !e || !s && e) return "同時填寫或同時取消";
    if (s && e && sameDay && toMin(e) < toMin(s)) return "結束時間不能早於開始時間";
    return "";
};
const TimeInput = ({ value, onChange, className = "", autoFocus, id, disabled }) => {
    const [h, m] = (value || "").split(":");
    const sel = `tbc-time-sel bg-transparent outline-none cursor-pointer text-center ${h === void 0 || h === "" ? "text-slate-400" : "text-slate-900"}`;
    return (
        <div className={`tbc-time flex items-center gap-1 ${className}`}>
            <select
                id={id}
                disabled={disabled}
                autoFocus={autoFocus}
                aria-label="時"
                value={h || ""}
                className={sel}
                onChange={(e) => {
                    const nh = e.target.value;
                    onChange(nh === "" ? "" : `${nh}:${m || "00"}`);
                }}
            >
                <option value="">
                    --
                </option>
                {HOURS.map((x) => (
                    <option key={x} value={x}>
                        {x}
                    </option>
                ))}
            </select>
            <span className="text-slate-400">
                :
            </span>
            <select
                disabled={disabled}
                aria-label="分"
                value={m || ""}
                className={sel}
                onChange={(e) => {
                    const nm = e.target.value;
                    onChange(nm === "" && !h ? "" : `${h || "00"}:${nm || "00"}`);
                }}
            >
                <option value="">
                    --
                </option>
                {MINUTES.map((x) => (
                    <option key={x} value={x}>
                        {x}
                    </option>
                ))}
            </select>
        </div>
    );
};
const PickMenu = ({ id, options, selected, multi, onChange, bad, className = "" }) => {
    const [open, setOpen] = useState(false);
    const names = options.filter((o) => selected.has(o.id)).map((o) => o.label);
    const toggle = (oid) => {
        if (!multi) {
            onChange(new Set([oid]));
            setOpen(false);
            return;
        }
        const n = new Set(selected);
        if (n.has(oid)) n.delete(oid);
        else n.add(oid);
        onChange(n);
    };
    return (
        <div className={`relative ${className}`}>
            <button
                id={id}
                type="button"
                onClick={() => setOpen((v) => !v)}
                className={`tbc-pick w-full flex items-center justify-between gap-2 bg-slate-50 border rounded-lg px-3 py-2.5 text-left outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${bad ? "border-red-400 ring-2 ring-red-200" : "border-slate-200"}`}
            >
                <span
                    className={`truncate ${names.length ? "text-slate-900" : "text-slate-400"}`}
                >
                    {names.length ? names.join("、") : "請選擇"}
                </span>
                <ChevronDown size={16} className="text-slate-400 shrink-0" />
            </button>
            {open && (
                <>
                    <div className="fixed inset-0 z-[110]" onClick={() => setOpen(false)} />
                    <div
                        className="tbc-pick-menu absolute left-0 right-0 top-full mt-1 z-[120] bg-white rounded-xl shadow-hover-soft border border-slate-100 p-1.5 animate-fade-in"
                    >
                        {options.map((o) => (
                            <label
                                key={o.id}
                                className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-50 cursor-pointer select-none"
                            >
                                <input
                                    type={multi ? "checkbox" : "radio"}
                                    checked={selected.has(o.id)}
                                    onChange={() => toggle(o.id)}
                                    className="accent-indigo-600"
                                />
                                {o.label}
                            </label>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};
const DoerEditor = ({ canEdit, options, ids, onSave, children }) => {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ x: 0, y: 0 });
    const [sel, setSel] = useState(() => new Set(ids));
    if (!canEdit) return children;
    const start = (e) => {
        const b = e.currentTarget.getBoundingClientRect();
        setPos({ x: Math.min(b.left, window.innerWidth - 190), y: Math.min(b.bottom + 4, window.innerHeight - 200) });
        setSel(new Set(ids));
        setOpen(true);
    };
    const finish = () => {
        setOpen(false);
        const same = sel.size === ids.length && ids.every((x) => sel.has(x));
        if (!same) onSave([...sel]);
    };
    const toggle = (id) => setSel((v) => {
        const n = new Set(v);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
    });
    return (
        <div>
            <div
                onClick={start}
                title="更換執行"
                className="tbc-doer-edit cursor-pointer hover:bg-slate-100/80 rounded px-1.5 py-1 -mx-1.5 min-h-[1.9em]"
            >
                {children}
            </div>
            {open && (
                <>
                    <div className="fixed inset-0 z-[60]" onClick={finish} />
                    <div
                        style={{ left: pos.x, top: pos.y }}
                        className="tbc-doer-menu fixed z-[70] w-44 bg-white rounded-xl shadow-hover-soft border border-slate-100 p-1.5 animate-fade-in"
                    >
                        {options.map((o) => (
                            <label
                                key={o.id}
                                className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-50 cursor-pointer select-none"
                            >
                                <input
                                    type="checkbox"
                                    checked={sel.has(o.id)}
                                    onChange={() => toggle(o.id)}
                                    className="accent-indigo-600"
                                />
                                {o.label}
                            </label>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};
const EditableText = ({ value, placeholder, canEdit, onSave, className = "", centerEmpty }) => {
    const [editing, setEditing] = useState(false);
    const [text, setText] = useState(value || "");
    const cancelRef = useRef(false);
    useEffect(() => {
        if (!editing) setText(value || "");
    }, [value, editing]);
    const commit = async () => {
        setEditing(false);
        if (cancelRef.current) {
            cancelRef.current = false;
            return;
        }
        const v = text.trim();
        if (v !== (value || "").trim()) await onSave(v);
    };
    if (!editing) {
        return (
            <div
                onClick={() => canEdit && setEditing(true)}
                className={`${className} ${canEdit ? "cursor-text hover:bg-slate-100/80" : ""} ${!value && centerEmpty ? "text-center" : ""} rounded px-1.5 py-1 -mx-1.5 min-h-[1.9em] break-words`}
            >
                {value ? value : canEdit ? (
                    <span className={`text-slate-300 ${centerEmpty ? "block text-center" : ""}`}>
                        {placeholder}
                    </span>
                ) : null}
            </div>
        );
    }
    return (
        <textarea
            autoFocus
            rows={1}
            value={text}
            ref={(el) => {
                if (el) {
                    el.style.height = "auto";
                    el.style.height = el.scrollHeight + 2 + "px";
                }
            }}
            onFocus={(e) => {
                const n = e.currentTarget.value.length;
                e.currentTarget.setSelectionRange(n, n);
            }}
            onChange={(e) => setText(e.target.value.replace(/\n/g, " "))}
            onBlur={commit}
            onKeyDown={(e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    e.currentTarget.blur();
                }
                if (e.key === "Escape") {
                    cancelRef.current = true;
                    e.currentTarget.blur();
                }
            }}
            className="block w-full resize-none overflow-hidden bg-white border border-indigo-300 ring-2 ring-indigo-500/20 rounded px-1.5 py-1 outline-none font-normal text-slate-900 leading-normal break-words"
        />
    );
};
const EditableRange = ({ type, a, b, canEdit, children, onSave, validate }) => {
    const [editing, setEditing] = useState(false);
    const [problem, setProblem] = useState("");
    const [va, setVa] = useState(a || "");
    const [vb, setVb] = useState(b || "");
    const cancelRef = useRef(false);
    useEffect(() => {
        if (!editing) {
            setVa(a || "");
            setVb(b || "");
        }
    }, [a, b, editing]);
    const finish = async () => {
        if (cancelRef.current) {
            cancelRef.current = false;
            setEditing(false);
            setProblem("");
            return;
        }
        const msg = validate ? validate(va, vb) : "";
        if (msg) {
            setProblem(msg);
            return;
        }
        setProblem("");
        setEditing(false);
        if (va !== (a || "") || vb !== (b || "")) await onSave(va, vb);
    };
    if (!editing) {
        return (
            <div
                onClick={() => canEdit && setEditing(true)}
                className={`${canEdit ? "cursor-pointer hover:bg-slate-100/80" : ""} rounded px-1.5 py-1 -mx-1.5 min-h-[1.9em]`}
            >
                {children}
            </div>
        );
    }
    const inputCls = "w-full bg-white border border-indigo-300 ring-2 ring-indigo-500/20 rounded px-1.5 py-0.5 outline-none text-[0.9em] font-normal text-slate-900";
    return (
        <div
            tabIndex={-1}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) finish();
            }}
            onKeyDown={(e) => {
                if (e.key === "Enter") finish();
                if (e.key === "Escape") {
                    cancelRef.current = true;
                    setEditing(false);
                    setProblem("");
                }
            }}
            className="flex flex-col gap-1"
        >
            <label className="flex items-center gap-1 text-[0.75em] text-slate-400">
                起
                {type === "time" ? <TimeInput autoFocus value={va} onChange={setVa} className={inputCls} /> : (
                    <input
                        autoFocus
                        type={type}
                        value={va}
                        onChange={(e) => setVa(e.target.value)}
                        className={inputCls}
                    />
                )}
            </label>
            <label className="flex items-center gap-1 text-[0.75em] text-slate-400">
                迄
                {type === "time" ? <TimeInput value={vb} onChange={setVb} className={inputCls} /> : (
                    <input
                        type={type}
                        value={vb}
                        onChange={(e) => setVb(e.target.value)}
                        className={inputCls}
                    />
                )}
            </label>
            {problem && (
                <div role="alert" className="tbc-range-err text-[0.75em] text-red-600">
                    {problem}
                </div>
            )}
        </div>
    );
};
const WorkModal = ({ mode, initial, presetRepeat, today, onClose, onSubmit, busy, people = [], meId, parent, spaces = [], onVenue }) => {
    const init = initial || {};
    const isRuleEdit = mode === "editRule";
    const showRepeat = mode !== "create";
    const [title, setTitle] = useState(init.title || "");
    const [startDate, setStartDate] = useState(init.start_date || today);
    const [startTime, setStartTime] = useState(hhmm(init.start_time));
    const [endDate, setEndDate] = useState(init.end_date || init.start_date || today);
    const [endTime, setEndTime] = useState(hhmm(init.end_time));
    const [priority, setPriority] = useState(init.priority || (mode === "createRule" ? "routine" : "normal"));
    const [note, setNote] = useState(init.note || "");
    const [venue, setVenue] = useState(null);   // 選好的場地預約（送出新增時才真正預約）
    const [isPublic, setIsPublic] = useState(false);
    const canVenue = mode === "create" && !parent;
    const [durMin, setDurMin] = useState(null);
    const [durLocked, setDurLocked] = useState(false);
    const [durCustomOpen, setDurCustomOpen] = useState(false);
    const [durCustom, setDurCustom] = useState("");
    const [hint, setHint] = useState("");
    const sameDay = mode === "createRule" || mode === "editRule" || startDate === endDate;
    useEffect(() => {
        if (!sameDay) {
            setStartTime("");
            setEndTime("");
            setDurMin(null);
            setDurLocked(false);
            setDurCustomOpen(false);
            setHint("");
        }
    }, [sameDay]);
    const derive = (st, et) => {
        const a = toMin(st), b = toMin(et);
        if (!sameDay || a === null || b === null || b <= a) {
            setDurMin(null);
            setDurCustomOpen(false);
            return;
        }
        setDurMin(b - a);
        setDurCustomOpen(false);
    };
    const applyDur = (min, st, et, edited) => {
        setHint("");
        if (!min) return;
        if (edited !== "end" && st) {
            const ne = toMin(st) + min;
            if (ne >= 1440) {
                setHint("工時超出當天，調整開始時間或工時");
                return;
            }
            if (et && toMin(et) !== ne) setHint("開始、結束時間和工時不符，已自動修正結束時間");
            setEndTime(fromMin(ne));
        } else if (et) {
            const ns = toMin(et) - min;
            if (ns < 0) {
                setHint("工時超出當天，調整結束時間或工時");
                return;
            }
            if (st && toMin(st) !== ns) setHint("開始、結束時間和工時不符，已自動修正開始時間");
            setStartTime(fromMin(ns));
        }
    };
    const onStartChange = (v) => {
        if (v === startTime) return;
        setStartTime(v);
        setHint("");
        if (durLocked && durMin) applyDur(durMin, v, endTime, "start");
        else derive(v, endTime);
    };
    const onEndChange = (v) => {
        if (v === endTime) return;
        setEndTime(v);
        setHint("");
        if (durLocked && durMin) applyDur(durMin, startTime, v, "end");
        else derive(startTime, v);
    };
    const onDurPick = (val) => {
        setHint("");
        if (val === "") {
            setDurLocked(false);
            setDurCustomOpen(false);
            derive(startTime, endTime);
            return;
        }
        if (val === "custom") {
            setDurLocked(true);
            setDurCustomOpen(true);
            setDurCustom(durMin ? hoursText(durMin) : "");
            return;
        }
        const min = Number(val);
        setDurLocked(true);
        setDurCustomOpen(false);
        setDurMin(min);
        applyDur(min, startTime, endTime, startTime ? "start" : "end");
    };
    const onCustomChange = (txt) => {
        setDurCustom(txt);
        setDurLocked(true);
        setDurCustomOpen(true);
        const h = parseFloat(txt);
        if (h > 0 && Math.round(h * 60) > availMax) {
            setDurMin(null);
            setHint(`工時不能超出當天，最多 ${hoursText(availMax)} 小時`);
            return;
        }
        if (h > 0 && h < 24) {
            const min = Math.round(h * 60);
            setDurMin(min);
            applyDur(min, startTime, endTime, startTime ? "start" : "end");
        } else {
            setDurMin(null);
            setHint("");
        }
    };
    const availMax = startTime ? 1439 - toMin(startTime) : endTime ? toMin(endTime) : 1439;
    const durSelValue = durCustomOpen ? "custom" : durMin === null ? "" : DUR_PRESETS.some(([m]) => m === durMin) ? String(durMin) : "custom";
    const [repeat, setRepeat] = useState(isRuleEdit ? init.freq : mode === "createRule" ? "weekly" : "none");
    const weeklyOnly = mode === "createRule" || isRuleEdit && init.freq === "weekly";
    const [skipWeeks, setSkipWeeks] = useState(Array.isArray(init.skip_weeks) ? init.skip_weeks : []);
    const toggleSkip = (n) => setSkipWeeks((w) => w.includes(n) ? w.filter((x) => x !== n) : [...w, n].sort((a, b) => a - b));
    const [weekDays, setWeekDays] = useState(init.week_days || []);
    const [monthDay, setMonthDay] = useState(init.month_day ? String(init.month_day) : "");
    const [monthLast, setMonthLast] = useState(!!init.month_last_day);
    const [untilDate, setUntilDate] = useState(init.until_date || "");
    const [isActive, setIsActive] = useState(init.is_active === void 0 ? true : init.is_active);
    const pickOpts = useMemo(() => {
        const seen = new Set();
        const out = [];
        const add = (p) => {
            if (!seen.has(p.member_id)) {
                seen.add(p.member_id);
                out.push({ id: p.member_id, label: p.member_id === meId ? "我" : p.name });
            }
        };
        people.filter((p) => p.member_id === meId).forEach(add);
        people.filter((p) => LISTED_ROLES.includes(p.role)).forEach(add);
        if (meId && !seen.has(meId)) out.unshift({ id: meId, label: "我" });
        return out;
    }, [people, meId]);
    const [dispatcher, setDispatcher] = useState(() => new Set(meId ? [meId] : []));
    const [assignees, setAssignees] = useState(() => new Set(meId ? [meId] : []));
    const [err, setErr] = useState("");
    const [bad, setBad] = useState("");
    const fail = (msg, id) => {
        setErr(msg);
        setBad(id);
        setTimeout(() => {
            const el = document.getElementById(id);
            if (el) {
                el.scrollIntoView({ block: "center", behavior: "smooth" });
                try {
                    el.focus({ preventScroll: true });
                } catch (e) {
                }
            }
        }, 0);
    };
    const lbl = "text-xs font-medium text-slate-500";
    const inp = "w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 outline-none font-normal text-slate-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all";
    const toggleWd = (n) => setWeekDays((w) => w.includes(n) ? w.filter((x) => x !== n) : [...w, n]);
    const openVenue = () => {
        if (!startDate) return fail("先選開始日期", "tbc-f-start");
        if (startDate < today) return fail("不能預約過去的日期", "tbc-f-start");
        if (endDate !== startDate) return fail("場地預約限單日", "tbc-f-end");
        onVenue && onVenue({
            title: title.trim(),
            date: startDate,
            start: startTime,
            end: endTime,
            duration: startTime && endTime ? toMin(endTime) - toMin(startTime) : durMin || 0,
            current: venue ? venue.f : null,
            apply: (f) => {
                const d = f.dates[0];
                setVenue({ f, name: (spaces.find((x) => x.id === f.space_id) || {}).name || "" });
                setStartDate(d);
                setEndDate(d);
                setStartTime(f.start_time);
                setEndTime(f.end_time);
                setTitle(f.title);
                setErr("");
                setBad("");
            }
        });
    };
    const submit = () => {
        setErr("");
        setBad("");
        if (!title.trim()) return fail(parent ? "輸入子工作" : "輸入工作摘要", "tbc-f-title");
        if (mode === "create" && dispatcher.size === 0) return fail("選擇派工者", "tbc-f-disp");
        if (mode === "create" && assignees.size === 0) return fail("選擇執行者", "tbc-f-doer");
        if (!startDate) return fail("開始日期必填", "tbc-f-start");
        if (durMin && !startTime && !endTime) return fail("填寫開始時間或結束時間", "tbc-f-stime");
        if (startTime && !endTime || !startTime && endTime) return fail("同時填寫或同時取消", startTime ? "tbc-f-etime" : "tbc-f-stime");
        if (startTime && endTime && sameDay && toMin(endTime) < toMin(startTime)) return fail("結束時間不能早於開始時間", "tbc-f-etime");
        if (repeat === "none" && (!endDate || endDate < startDate)) return fail("結束日期不能早於開始日期", "tbc-f-end");
        if (repeat === "weekly" && weekDays.length === 0) return fail("至少選一個星期", "tbc-f-week");
        if (repeat === "monthly" && !monthDay && !monthLast) return fail("選日期，或勾選「每月最後一天」", "tbc-f-month");
        if (repeat !== "none" && untilDate && untilDate < startDate) return fail("重複的結束日不能早於開始日", "tbc-f-until");
        onSubmit({
            title: title.trim(),
            startDate,
            startTime: sameDay ? startTime || null : null,
            endDate: repeat === "none" ? endDate : startDate,
            endTime: sameDay ? endTime || null : null,
            priority,
            note: note.trim() || null,
            repeat,
            weekdaysOnly: false,
            weekDays: repeat === "weekly" ? weekDays : [],
            skipWeeks: repeat === "weekly" ? skipWeeks : [],
            monthDay: repeat === "monthly" && monthDay ? Number(monthDay) : null,
            monthLast: repeat === "monthly" && monthLast,
            untilDate: untilDate || null,
            isActive,
            assigneeIds: [...assignees],
            dispatcherId: [...dispatcher][0] || meId,
            venue: canVenue && venue ? venue.f : null,
            isPublic: canVenue ? isPublic : false
        });
    };
    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
        >
            <div
                className="bg-white w-full max-w-2xl max-h-[92dvh] rounded-2xl shadow-hover-soft overflow-hidden flex flex-col animate-fade-in border border-slate-100"
            >
                <div
                    className="px-5 py-4 border-b border-slate-100 flex justify-between items-center shrink-0"
                >
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        {isRuleEdit ? (
                            <>
                                <CycleIcon className="text-indigo-600" size={20} />
                                {" 修改週期工作"}
                            </>
                        ) : mode === "createRule" ? (
                            <>
                                <CycleIcon className="text-indigo-600" size={20} />
                                {" 新增週期工作"}
                            </>
                        ) : (
                            <>
                                <Plus className="text-indigo-600" size={20} />
                                {" "}
                                {parent ? "新增子工作" : "新增"}
                            </>
                        )}
                    </h3>
                    <button
                        onClick={onClose}
                        className="p-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-slate-400 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>
                <div className="p-5 overflow-y-auto custom-scrollbar space-y-5 flex-1">
                    <div className="space-y-1.5">
                        <label className={lbl}>
                            {parent ? "子工作" : "工作摘要"}
                            <span className="text-red-500">
                                *
                            </span>
                        </label>
                        <div className="flex items-center gap-4">
                            <input
                                id="tbc-f-title"
                                autoFocus
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="簡短描述工作內容"
                                className={`${inp} flex-1 min-w-0 ${bad === "tbc-f-title" ? "!border-red-400 ring-2 ring-red-200" : ""}`}
                            />
                        </div>
                    </div>
                    {mode === "create" && pickOpts.length > 0 && (
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className={lbl}>
                                    派工
                                    <span className="text-red-500">
                                        *
                                    </span>
                                </label>
                                <PickMenu
                                    id="tbc-f-disp"
                                    options={pickOpts}
                                    selected={dispatcher}
                                    onChange={setDispatcher}
                                    bad={bad === "tbc-f-disp"}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className={lbl}>
                                    執行
                                    <span className="text-red-500">
                                        *
                                    </span>
                                </label>
                                <PickMenu
                                    id="tbc-f-doer"
                                    options={pickOpts}
                                    selected={assignees}
                                    multi
                                    onChange={setAssignees}
                                    bad={bad === "tbc-f-doer"}
                                />
                            </div>
                        </div>
                    )}
                    {canVenue && (
                        <div className="flex items-center gap-4 flex-wrap">
                            {spaces.length > 0 && (!venue ? (
                                <button
                                    type="button"
                                    id="tbc-f-space"
                                    onClick={openVenue}
                                    className="h-11 px-4 rounded-lg border border-dashed border-slate-300 text-slate-600 hover:bg-slate-50 hover:border-slate-400 inline-flex items-center gap-2 text-sm font-medium transition-colors"
                                >
                                    <Plus size={16} />
                                    {"場地預約（選填）"}
                                </button>
                            ) : (
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={openVenue}
                                        title="點選修改場地預約"
                                        className="h-10 px-4 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-medium transition-colors"
                                    >
                                        {venue.name}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setVenue(null)}
                                        aria-label="移除場地預約"
                                        title="移除場地預約"
                                        className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            ))}
                            <button
                                type="button"
                                role="switch"
                                aria-checked={isPublic}
                                onClick={() => setIsPublic((v) => !v)}
                                className="flex items-center gap-2 shrink-0 text-sm text-slate-700 select-none"
                            >
                                <span className={`relative w-11 h-6 rounded-full transition-colors ${isPublic ? "bg-indigo-600" : "bg-slate-300"}`}>
                                    <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${isPublic ? "translate-x-5" : ""}`} />
                                </span>
                                公開
                            </button>
                        </div>
                    )}
                    {showRepeat && (
                        <div className="space-y-1.5">
                            <label className={lbl}>
                                {weeklyOnly ? "在這幾天重複" : "重複"}
                            </label>
                            {!weeklyOnly && (
                                <div
                                    className="flex items-center bg-slate-50 p-1.5 rounded-lg border border-slate-200 w-max"
                                >
                                    {[["none", "不重複"], ["weekly", "每週"], ["monthly", "每月"]].filter(([k]) => !((isRuleEdit || mode === "createRule") && k === "none")).map(([k, t]) => (
                                        <button
                                            key={k}
                                            type="button"
                                            onClick={() => setRepeat(k)}
                                            className={`h-8 px-4 rounded-md text-xs font-medium transition-all ${repeat === k ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}`}
                                        >
                                            {t}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {repeat === "weekly" && (
                                <div
                                    id="tbc-f-week"
                                    tabIndex={-1}
                                    className={`flex gap-2 pt-1 flex-wrap outline-none rounded-lg ${bad === "tbc-f-week" ? "ring-2 ring-red-200" : ""}`}
                                >
                                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                                        <button
                                            key={n}
                                            type="button"
                                            onClick={() => toggleWd(n)}
                                            className={`w-10 h-10 rounded-full border text-sm font-medium transition-all ${weekDays.includes(n) ? "bg-indigo-600 border-indigo-600 text-white shadow-sm" : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"}`}
                                        >
                                            {WD[n % 7]}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {repeat === "weekly" && weeklyOnly && (
                                <div className="space-y-1.5 pt-3">
                                    <label className={lbl}>
                                        每月暫停週次
                                    </label>
                                    <div className="flex gap-2 flex-wrap">
                                        {[1, 2, 3, 4, 5].map((n) => (
                                            <button
                                                key={n}
                                                type="button"
                                                onClick={() => toggleSkip(n)}
                                                className={`h-8 px-3 rounded-full border text-xs font-medium transition-all ${skipWeeks.includes(n) ? "bg-amber-500 border-amber-500 text-white shadow-sm" : "bg-white border-slate-200 text-slate-600 hover:border-amber-300"}`}
                                            >
                                                {`第${n}週`}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {repeat === "monthly" && (
                                <div className="flex items-center gap-4 pt-1 flex-wrap">
                                    <select
                                        id="tbc-f-month"
                                        value={monthDay}
                                        onChange={(e) => setMonthDay(e.target.value)}
                                        className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none text-sm text-slate-900"
                                    >
                                        <option value="">
                                            不指定
                                        </option>
                                        {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
                                            <option key={n} value={n}>
                                                {n}
                                                {" 日"}
                                            </option>
                                        ))}
                                    </select>
                                    <label
                                        className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={monthLast}
                                            onChange={(e) => setMonthLast(e.target.checked)}
                                            className="accent-indigo-600"
                                        />
                                        {" 每月最後一天"}
                                    </label>
                                    {monthDay && Number(monthDay) > 28 && !monthLast && (
                                        <span className="text-xs text-amber-600">
                                            {" 如果沒有"}
                                            {monthDay}
                                            {" 日，排程自動略過，建議勾選「每月最後一天」"}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className={lbl}>
                                開始日期
                            </label>
                            <input
                                id="tbc-f-start"
                                type="date"
                                value={startDate}
                                disabled={!!venue}
                                onChange={(e) => {
                                    setStartDate(e.target.value);
                                    if (endDate < e.target.value) setEndDate(e.target.value);
                                }}
                                className={`${inp} disabled:opacity-60 disabled:cursor-not-allowed ${bad === "tbc-f-start" ? "!border-red-400 ring-2 ring-red-200" : ""}`}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className={lbl}>
                                開始時間
                                {sameDay ? "（選填）" : "（禁填）"}
                            </label>
                            <TimeInput
                                disabled={!sameDay || !!venue}
                                id="tbc-f-stime"
                                value={startTime}
                                onChange={onStartChange}
                                className={`${inp} !w-auto min-w-[8rem] ${bad === "tbc-f-stime" ? "!border-red-400 ring-2 ring-red-200" : ""}`}
                            />
                        </div>
                        {repeat === "none" ? (
                            <div className="space-y-1.5">
                                <label className={lbl}>
                                    結束日期
                                </label>
                                <input
                                    id="tbc-f-end"
                                    type="date"
                                    value={endDate}
                                    min={startDate}
                                    disabled={!!venue}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className={`${inp} disabled:opacity-60 disabled:cursor-not-allowed ${bad === "tbc-f-end" ? "!border-red-400 ring-2 ring-red-200" : ""}`}
                                />
                            </div>
                        ) : (
                            <div className="space-y-1.5">
                                <label className={lbl}>
                                    結束日期（選填）
                                </label>
                                <input
                                    id="tbc-f-until"
                                    type="date"
                                    value={untilDate}
                                    min={startDate}
                                    onChange={(e) => setUntilDate(e.target.value)}
                                    className={inp}
                                />
                            </div>
                        )}
                        <div className="space-y-1.5">
                            <label className={lbl}>
                                結束時間
                                {sameDay ? "（選填）" : "（禁填）"}
                            </label>
                            {(() => {
                                const pb = startTime && endTime ? timeProblem(startTime, endTime, !startDate || repeat !== "none" || endDate === startDate) : "";
                                return pb ? (
                                    <div role="alert" className="tbc-time-err text-xs text-red-600">
                                        {pb}
                                    </div>
                                ) : null;
                            })()}
                            <TimeInput
                                disabled={!sameDay || !!venue}
                                id="tbc-f-etime"
                                value={endTime}
                                onChange={onEndChange}
                                className={`${inp} !w-auto min-w-[8rem] ${bad === "tbc-f-etime" ? "!border-red-400 ring-2 ring-red-200" : ""}`}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className={lbl}>
                                優先順序
                            </label>
                            <div
                                className="flex items-center bg-slate-50 p-1.5 rounded-lg border border-slate-200 w-max"
                            >
                                {[["routine", "例行"], ["normal", "普通"], ["urgent", "緊急"]].map(([k, t]) => (
                                    <button
                                        key={k}
                                        type="button"
                                        onClick={() => setPriority(k)}
                                        className={`h-8 px-4 rounded-md text-xs font-medium transition-all ${priority === k ? k === "urgent" ? "bg-white text-red-600 shadow-sm" : k === "routine" ? "bg-white text-violet-600 shadow-sm" : "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:bg-slate-200/50"}`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <label className={lbl}>
                                工時
                                {sameDay ? "（選填）" : "（禁填）"}
                            </label>
                            <div className="flex items-center gap-2">
                                <select
                                    id="tbc-f-dur"
                                    disabled={!sameDay}
                                    aria-label="工時"
                                    value={durSelValue}
                                    onChange={(e) => onDurPick(e.target.value)}
                                    className={`${inp} !w-auto min-w-[8rem] cursor-pointer ${durSelValue ? "text-slate-900" : "text-slate-400"}`}
                                >
                                    <option value="">
                                        --
                                    </option>
                                    {DUR_PRESETS.map(([m, t]) => (
                                        <option key={m} value={m} disabled={m > availMax}>
                                            {t}
                                        </option>
                                    ))}
                                    <option value="custom">
                                        自訂
                                    </option>
                                </select>
                                {durSelValue === "custom" && (
                                    <label
                                        className="flex items-center gap-1.5 text-sm text-slate-500 whitespace-nowrap"
                                    >
                                        <input
                                            aria-label="自訂工時（小時）"
                                            type="number"
                                            min="0.25"
                                            max={Math.floor(availMax / 60 * 100) / 100}
                                            step="0.25"
                                            value={durCustomOpen ? durCustom : durMin ? hoursText(durMin) : ""}
                                            onChange={(e) => onCustomChange(e.target.value)}
                                            className="tbc-dur-custom w-20 bg-slate-50 border border-slate-200 rounded-lg px-2 py-2 outline-none text-slate-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                        />
                                        小時
                                    </label>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <label className={lbl}>
                            備註
                        </label>
                        <textarea
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            rows={2}
                            className={inp}
                        />
                    </div>
                    {hint && (
                        <div
                            className="tbc-hint bg-amber-50 border border-amber-200 text-amber-700 text-sm rounded-lg px-4 py-3"
                        >
                            {hint}
                        </div>
                    )}
                    {err && (
                        <div
                            className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-lg px-4 py-2.5 flex items-center gap-2"
                        >
                            <AlertCircle size={16} />
                            {" "}
                            {err}
                        </div>
                    )}
                </div>
                <div
                    className="p-3 bg-white flex gap-2 border-t border-slate-100 shrink-0"
                >
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-full transition-colors"
                    >
                        取消
                    </button>
                    <button
                        onClick={submit}
                        disabled={busy}
                        className="flex-1 py-3 font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-full transition-colors disabled:opacity-50"
                    >
                        {isRuleEdit ? "儲存" : repeat === "none" ? "新增" : "儲存"}
                    </button>
                </div>
            </div>
        </div>
    );
};
const WorkLog = ({ session, supabase, utils, shell, setBadge }) => {
    const [now, setNow] = useState(getNow());
    const [me, setMe] = useState(null);
    const [people, setPeople] = useState([]);
    const [accessError, setAccessError] = useState("");
    const [spaces, setSpaces] = useState([]);
    const [venueMap, setVenueMap] = useState({});   // 工作 id → 場地預約摘要（名稱、狀態）
    const [venueDlg, setVenueDlg] = useState(null);   // 場地預約的「新增預約」視窗
    const [venuePanel, setVenuePanel] = useState(null);   // 點「場地」欄開的小面板
    const venueSubmitRef = useRef(null);
    const venueSavedRef = useRef(false);
    const [flat, setFlat] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [confirmAction, setConfirmAction] = useState(null);
    const [viewWho, setViewWho] = useState("mine");
    const [viewRange, setViewRange] = useState("today");
    const [customStart, setCustomStart] = useState("");
    const [customEnd, setCustomEnd] = useState("");
    const [selected, setSelected] = useState(new Set());
    const [searchText, setSearchText] = useState("");
    const [sort, setSort] = useState({ col: null, dir: "asc" });
    const clickSort = (id) => setSort((s0) => s0.col !== id ? { col: id, dir: "asc" } : s0.dir === "asc" ? { col: id, dir: "desc" } : { col: null, dir: "asc" });
    const [fontKey, setFontKey] = useState(loadWorkFont);
    const pickFont = (id) => {
        setFontKey(id);
        saveFontId(id);
    };
    const [hiddenCols, setHiddenCols] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("tbcWorkHiddenCols") || "[]");
        } catch (e) {
            return [];
        }
    });
    const toggleCol = (id) => setHiddenCols((h) => {
        const n = h.includes(id) ? h.filter((x) => x !== id) : [...h, id];
        try {
            localStorage.setItem("tbcWorkHiddenCols", JSON.stringify(n));
        } catch (e) {
        }
        return n;
    });
    const [colMenuOpen, setColMenuOpen] = useState(false);
    const hx = React.createElement;
    const [colOrder, setColOrder] = useState(() => {
        try {
            const v = JSON.parse(localStorage.getItem("tbcWorkColOrder") || "[]");
            return Array.isArray(v) ? v : [];
        } catch (e) {
            return [];
        }
    });
    const [colWidths, setColWidths] = useState(() => {
        try {
            const v = JSON.parse(localStorage.getItem("tbcWorkColWidths") || "{}");
            return v && typeof v === "object" ? v : {};
        } catch (e) {
            return {};
        }
    });
    const saveColWidth = (id, px) => setColWidths((w0) => {
        const n = { ...w0 };
        if (px) n[id] = px;
        else delete n[id];
        try {
            localStorage.setItem("tbcWorkColWidths", JSON.stringify(n));
        } catch (e) {
        }
        return n;
    });
    const startResize = (e, c, side) => {
        e.preventDefault();
        e.stopPropagation();
        const th = e.currentTarget.parentElement;
        const startX = e.clientX;
        const startW = th.getBoundingClientRect().width;
        const onMove = (ev) => {
            const w = Math.max(c.id === "title" ? 120 : 40, Math.round(startW + ev.clientX - startX));
            setColWidths((w0) => ({ ...w0, [c.id]: w }));
        };
        const onUp = (ev) => {
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
            const w = Math.max(c.id === "title" ? 120 : 40, Math.round(startW + ev.clientX - startX));
            saveColWidth(c.id, w);
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
    };
    const resizeHandles = (c) => {
        return [1].map(() => (
            <span
                key="rz"
                role="separator"
                aria-label="調整欄寬"
                title="拖曳調整欄寬（雙擊恢復自動）"
                draggable={false}
                onMouseDown={(e) => startResize(e, c, "r")}
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => { e.stopPropagation(); saveColWidth(c.id, null); }}
                style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 8, cursor: "col-resize", zIndex: 5, background: "transparent", transition: "background 0.12s" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(129,140,248,0.55)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            />
        ));
    };
    const [colDrag, setColDrag] = useState(null);
    const [colOver, setColOver] = useState(null);
    const readOpen = (k) => {
        try {
            return localStorage.getItem(k) !== "0";
        } catch (e) {
            return true;
        }
    };
    const [overdueOpen, setOverdueOpen] = useState(() => readOpen("tbcWorkOverdueOpen"));
    const [holdOpen, setHoldOpen] = useState(() => readOpen("tbcWorkHoldOpen"));
    const flipOpen = (key, set) => set((v) => {
        const n = !v;
        try {
            localStorage.setItem(key, n ? "1" : "0");
        } catch (e) {
        }
        return n;
    });
    const [quickTitle, setQuickTitle] = useState("");
    const [quickDate, setQuickDate] = useState("");
    const [busy, setBusy] = useState(false);
    const [unlocked, setUnlocked] = useState(() => new Set());
    const [modal, setModal] = useState(null);
    const [rulesOpen, setRulesOpen] = useState(false);
    const [peopleMenuOpen, setPeopleMenuOpen] = useState(false);
    const backToRules = useRef(false);
    const [rules, setRules] = useState([]);
    const [expanded, setExpanded] = useState(() => new Set());
    const [subFlat, setSubFlat] = useState([]);
    const [notes, setNotes] = useState([]);
    const [noticeFlat, setNoticeFlat] = useState([]);
    const viewRef = useRef("mine");
    const PAGE_SIZE = 20;
    const [kw, setKw] = useState("");
    const [searchFlat, setSearchFlat] = useState([]);
    const [searchSubFlat, setSearchSubFlat] = useState([]);
    const [searchBusy, setSearchBusy] = useState(false);
    const [page, setPage] = useState(1);
    const [pageText, setPageText] = useState("1");
    const searchReq = useRef(0);
    const kwRef = useRef("");
    const [menu, setMenu] = useState(null);
    const [menuPub, setMenuPub] = useState(null);   // 列選單「公開」開關目前狀態（null = 讀取中）
    const [drag, setDrag] = useState(null);
    const [dragReady, setDragReady] = useState(null);
    const [overKey, setOverKey] = useState(null);
    const fs = (FONTS.find((f) => f.id === fontKey) || FONTS[1]).px;
    const ic = fs + 3;
    const today = now.date;
    const reqRef = useRef(0);
    // 全站統一提示：共用 toast（黑底、置中、5 秒）。type 保留只為相容舊呼叫，不再分顏色
    const showMessage = (type, text) => {
        toast(text);
    };
    const call = async (fn, args) => {
        const { data, error } = await supabase.rpc(fn, args || {});
        if (error) throw error;
        return data;
    };
    const act = async (fn, okText) => {
        try {
            const r = await fn();
            await loadData(true);
            if (kwRef.current.trim()) loadSearch();
            loadNotes();
            if (viewRef.current === "notice") loadNoticeItems();
            if (okText) showMessage("success", typeof okText === "function" ? okText(r) : okText);
            return r;
        } catch (e) {
            showMessage("error", friendlyError(e));
            await loadData(true);
            if (kwRef.current.trim()) loadSearch();
            return void 0;
        }
    };
    const range = useMemo(() => {
        if (viewRange === "today") return { start: today, end: today };
        if (viewRange === "month") {
            const [y, m] = today.split("-").map(Number);
            return { start: `${y}-${String(m).padStart(2, "0")}-01`, end: fmtD(Date.UTC(y, m, 0)) };
        }
        if (viewRange === "week") {
            const s2 = mondayOf(today);
            return { start: s2, end: addDays(s2, 6) };
        }
        const s = customStart || today;
        const e = customEnd || s;
        return s <= e ? { start: s, end: e } : { start: e, end: s };
    }, [viewRange, customStart, customEnd, today]);
    useEffect(() => {
        const t = setInterval(() => setNow((prev) => {
            const n = getNow();
            return n.date === prev.date && n.time === prev.time ? prev : n;
        }), 3e4);
        return () => clearInterval(t);
    }, []);
    const loadPeople = async () => {
        try {
            const myId = await call("work_current_member");
            const list = await call("work_list_people");
            setMe(myId);
            setPeople(list || []);
            setSelected(new Set((list || []).filter((p) => LISTED_ROLES.includes(p.role)).map((p) => p.member_id)));
            setAccessError("");
            return true;
        } catch (e) {
            setAccessError(friendlyError(e));
            return false;
        }
    };
    const loadData = async (silent) => {
        const req = ++reqRef.current;
        if (!silent) setIsLoading(true);
        try {
            const fetchAll = utils && utils.fetchAllData ? utils.fetchAllData : (fn) => fn();
            const ok = (res) => {
                if (res && res.error) throw res.error;
                return res && res.data || [];
            };
            const a = ok(await fetchAll(() => supabase.from("work_items").select("*, work_assignees(*)").is("canceled_at", null).is("parent_id", null).lte("start_date", range.end).gte("end_date", range.start)));
            const od = ok(await fetchAll(() => supabase.from("work_items").select("id, work_assignees!inner(id)").is("canceled_at", null).is("parent_id", null).lte("end_date", today).neq("work_assignees.status", "done").is("work_assignees.skipped_at", null)));
            const hd = ok(await fetchAll(() => supabase.from("work_items").select("id, work_assignees!inner(id)").is("canceled_at", null).is("parent_id", null).eq("work_assignees.status", "on_hold")));
            const have = new Set(a.map((x) => x.id));
            const needIds = [...od, ...hd].map((x) => x.id).filter((id, i, arr) => !have.has(id) && arr.indexOf(id) === i);
            let extra = [];
            if (needIds.length) {
                extra = ok(await fetchAll(() => supabase.from("work_items").select("*, work_assignees(*)").in("id", needIds)));
            }
            if (req !== reqRef.current) return;
            const rows = [];
            for (const it of [...a, ...extra]) {
                const { work_assignees: as, ...item } = it;
                for (const asg of as || []) rows.push({ key: asg.id, item: { ...item, assigneeCount: (as || []).length, assigneeIds: (as || []).map((x) => x.member_id) }, a: asg });
            }
            setFlat(rows);
            const pids = [...new Set(rows.map((r) => r.item.id))];
            const subRows = [];
            if (pids.length) {
                const sub = ok(await fetchAll(() => supabase.from("work_items").select("*, work_assignees(*)").in("parent_id", pids).is("canceled_at", null)));
                for (const it of sub) {
                    const { work_assignees: as, ...item } = it;
                    for (const asg of as || []) subRows.push({ key: asg.id, item: { ...item, assigneeCount: (as || []).length, assigneeIds: (as || []).map((x) => x.member_id) }, a: asg });
                }
            }
            if (req !== reqRef.current) return;
            setSubFlat(subRows);
        } catch (e) {
            if (req === reqRef.current) showMessage("error", "讀取失敗：" + friendlyError(e));
        } finally {
            if (req === reqRef.current && !silent) setIsLoading(false);
        }
    };
    const toRows = (list) => {
        const rows = [];
        for (const it of list) {
            const { work_assignees: as, ...item } = it;
            for (const asg of as || []) rows.push({ key: asg.id, item: { ...item, assigneeCount: (as || []).length, assigneeIds: (as || []).map((x) => x.member_id) }, a: asg });
        }
        return rows;
    };
    const loadSearch = async (word) => {
        const w = (word === void 0 ? kwRef.current : word).trim();
        const req = ++searchReq.current;
        const terms = [...new Set(w.split(/\s+/).map((x) => x.replace(/[\\%_]/g, "")).filter(Boolean))];
        if (!terms.length) {
            setSearchFlat([]);
            setSearchSubFlat([]);
            setSearchBusy(false);
            return;
        }
        setSearchBusy(true);
        try {
            const ok = (res) => {
                if (res && res.error) throw res.error;
                return res && res.data || [];
            };
            const idsFor = async (t) => {
                const esc = t.replace(/"/g, '\\"');
                const lw = t.toLowerCase();
                const ids = new Set();
                const hitText = ok(await supabase.from("work_items").select("id, parent_id").is("canceled_at", null).or(`title.ilike."%${esc}%",note.ilike."%${esc}%"`).limit(2e3));
                hitText.forEach((x) => ids.add(x.parent_id || x.id));
                const pids = people.filter((pp) => pp.name && pp.name.toLowerCase().includes(lw)).map((pp) => pp.member_id);
                if (pids.length) {
                    const byAsg = ok(await supabase.from("work_assignees").select("item_id, work_items!inner(parent_id, canceled_at)").in("member_id", pids).limit(2e3));
                    byAsg.forEach((x) => {
                        if (!x.work_items.canceled_at) ids.add(x.work_items.parent_id || x.item_id);
                    });
                    const byCreator = ok(await supabase.from("work_items").select("id, parent_id").is("canceled_at", null).in("creator_member_id", pids).limit(2e3));
                    byCreator.forEach((x) => ids.add(x.parent_id || x.id));
                }
                return ids;
            };
            let all = null;
            for (const t of terms) {
                const got = await idsFor(t);
                all = all === null ? [...got] : all.filter((id) => got.has(id));
                if (!all.length) break;
            }
            all = all || [];
            const items = [];
            for (let i = 0; i < all.length; i += 100) {
                items.push(...ok(await supabase.from("work_items").select("*, work_assignees(*)").in("id", all.slice(i, i + 100)).is("canceled_at", null)));
            }
            const rows = toRows(items);
            const subs = [];
            for (let i = 0; i < all.length; i += 100) {
                subs.push(...ok(await supabase.from("work_items").select("*, work_assignees(*)").in("parent_id", all.slice(i, i + 100)).is("canceled_at", null)));
            }
            if (req !== searchReq.current) return;
            setSearchFlat(rows);
            setSearchSubFlat(toRows(subs));
        } catch (e) {
            if (req === searchReq.current) showMessage("error", "搜尋失敗：" + friendlyError(e));
        } finally {
            if (req === searchReq.current) setSearchBusy(false);
        }
    };
    useEffect(() => {
        const t = setTimeout(() => {
            kwRef.current = searchText;
            setKw(searchText.trim());
        }, 300);
        return () => clearTimeout(t);
    }, [searchText]);
    useEffect(() => {
        setPage(1);
        if (me) loadSearch(kw);
    }, [kw, me, people]);
    useEffect(() => {
        setPage(1);
    }, [viewWho, selected]);
    useEffect(() => {
        setPageText(String(page));
    }, [page]);
    useEffect(() => {
        loadPeople();
        (async () => {
            try {
                const { data, error } = await supabase.from("venue_spaces").select("*").eq("is_active", true).order("sort_order").order("name");
                if (!error) setSpaces(data || []);
            } catch (e) {
            }
        })();
    }, []);
    useEffect(() => {
        if (me) loadData(false);
    }, [me, range.start, range.end, today]);
    useEffect(() => {
        if (viewRange === "custom" && !customStart) {
            setCustomStart(today);
            setCustomEnd(addDays(today, 6));
        }
    }, [viewRange]);
    const peopleMap = useMemo(() => {
        const m = {};
        people.forEach((p) => {
            m[p.member_id] = { name: p.name, role: p.role };
        });
        return m;
    }, [people]);
    const myPerson = me ? peopleMap[me] : null;
    const listedPeople = useMemo(() => people.filter((p) => LISTED_ROLES.includes(p.role)), [people]);
    const decorate = (r) => {
        const done = r.a.status === "done";
        const awaiting = r.a.status === "awaiting_confirm";
        const skipped = !!r.a.skipped_at || r.a.status === "on_hold";
        const endT = hhmm(r.item.end_time);
        const overdue = !done && !awaiting && !skipped && (r.item.end_date < now.date || r.item.end_date === now.date && endT && endT < now.time);
        return {
            ...r,
            done,
            awaiting,
            skipped,
            overdue,
            isMine: r.a.member_id === me,
            isCreator: r.item.creator_member_id === me,
            // 派工者（負責確認、退回）
            canManage: r.item.creator_member_id === me || r.item.entered_by === me,
            // 派工者或代為建立的人：可改內容、刪除
            isRoutine: r.item.assigneeCount === 1 && r.item.creator_member_id === r.a.member_id,
            isRecurring: !!r.item.recurring_rule_id,
            person: peopleMap[r.a.member_id],
            dispatcher: peopleMap[r.item.creator_member_id]
        };
    };
    const searching = kw !== "" && viewWho !== "notice";
    const { overdueRows, holdRows, groups, total, pages } = useMemo(() => {
        const inView = (r) => viewWho === "mine" ? r.isMine : viewWho === "tome" ? r.isMine && !r.isCreator : viewWho === "dispatched" ? r.canManage && !r.isMine : selected.has(r.a.member_id);
        if (searching) {
            const found = searchFlat.map(decorate).filter(inView).sort((x, y) => y.item.start_date.localeCompare(x.item.start_date) || (hhmm(x.item.start_time) || "99:99").localeCompare(hhmm(y.item.start_time) || "99:99") || x.a.sort_order - y.a.sort_order);
            const nPages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
            const cur = Math.min(page, nPages);
            const slice = found.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
            const byD = {};
            slice.forEach((r) => {
                (byD[r.item.start_date] = byD[r.item.start_date] || []).push(r);
            });
            const gs0 = Object.keys(byD).sort().reverse().map((date) => ({ date, rows: byD[date], canMove: false }));
            return { overdueRows: [], holdRows: [], groups: gs0, total: found.length, pages: nPages };
        }
        const rows = flat.map(decorate);
        const vis = rows.filter(inView);
        const od = vis.filter((r) => r.overdue).sort((x, y) => (x.item.end_date + hhmm(x.item.end_time)).localeCompare(y.item.end_date + hhmm(y.item.end_time)) || (x.person && x.person.name || "").localeCompare(y.person && y.person.name || ""));
        const isHold = (r) => r.skipped && !r.done && !r.awaiting;
        const hold = vis.filter(isHold).sort((x, y) => (x.item.start_date + hhmm(x.item.start_time)).localeCompare(y.item.start_date + hhmm(y.item.start_time)) || (x.person && x.person.name || "").localeCompare(y.person && y.person.name || ""));
        const inR = vis.filter((r) => !r.overdue && !isHold(r) && r.item.start_date <= range.end && r.item.end_date >= range.start);
        const byDate = {};
        inR.forEach((r) => {
            (byDate[r.item.start_date] = byDate[r.item.start_date] || []).push(r);
        });
        const gs = Object.keys(byDate).sort().map((date) => {
            const list = byDate[date].sort((x, y) => {
                if (viewWho !== "all") return x.a.sort_order - y.a.sort_order || String(x.a.created_at).localeCompare(String(y.a.created_at));
                const tx = hhmm(x.item.start_time) || "99:99";
                const ty = hhmm(y.item.start_time) || "99:99";
                return tx.localeCompare(ty) || (x.person && x.person.name || "").localeCompare(y.person && y.person.name || "");
            });
            const canMove = viewWho === "mine" && date >= range.start;
            return { date, rows: list, canMove };
        });
        let od2 = od, hd2 = hold, gs2 = gs;
        if (sort.col) {
            const k = sort.dir === "asc" ? 1 : -1;
            const zh = (a, b) => String(a || "").localeCompare(String(b || ""), "zh-Hant");
            const stRank = (r) => r.done ? 3 : r.awaiting ? 2 : r.skipped ? 1 : 0;
            const cmps = {
                title: (x, y) => zh(x.item.title, y.item.title),
                who: (x, y) => zh(x.dispatcher && x.dispatcher.name, y.dispatcher && y.dispatcher.name),
                doer: (x, y) => zh(x.person && x.person.name, y.person && y.person.name),
                status: (x, y) => stRank(x) - stRank(y),
                priority: (x, y) => (PRIORITY_RANK[x.item.priority] ?? 1) - (PRIORITY_RANK[y.item.priority] ?? 1),
                hours: (x, y) => {
                    const a = hoursNum(x.item), b = hoursNum(y.item);
                    if (a == null && b == null) return 0;
                    if (a == null) return 2 * k;
                    if (b == null) return -2 * k;
                    return a - b;
                },
                // 沒有工時的永遠排最後
                date: (x, y) => (x.item.start_date + hhmm(x.item.start_time)).localeCompare(y.item.start_date + hhmm(y.item.start_time))
            };
            const c = cmps[sort.col];
            if (c) {
                const by = (list) => [...list].sort((x, y) => k * c(x, y));
                if (sort.col === "date") {
                    od2 = by(od);
                    hd2 = by(hold);
                    gs2 = [...gs].sort((x, y) => k * x.date.localeCompare(y.date));
                } else {
                    od2 = by(od);
                    hd2 = by(hold);
                    gs2 = gs.map((g) => ({ ...g, rows: by(g.rows) }));
                }
            }
            gs2 = gs2.map((g) => ({ ...g, canMove: false }));
        }
        return { overdueRows: od2, holdRows: hd2, groups: gs2, total: od.length + hold.length + inR.length, pages: 1 };
    }, [flat, now, me, viewWho, selected, range, peopleMap, searching, searchFlat, page, sort]);
    useEffect(() => {
        if (page > pages) setPage(pages);
    }, [pages]);
    const subMap = useMemo(() => {
        const m = {};
        const seen = new Set();
        [...subFlat, ...searchSubFlat].filter((x) => !seen.has(x.key) && seen.add(x.key)).map(decorate).sort((x, y) => (x.item.start_date + hhmm(x.item.start_time)).localeCompare(y.item.start_date + hhmm(y.item.start_time)) || String(x.item.created_at).localeCompare(String(y.item.created_at))).forEach((r) => {
            (m[r.item.parent_id] = m[r.item.parent_id] || []).push(r);
        });
        return m;
    }, [subFlat, searchSubFlat, now, me, peopleMap]);
    const noticeRows = useMemo(() => {
        const when = {};
        const changed = {};
        notes.forEach((n) => {
            if (n.item_id && !n.read_at && !(n.item_id in when)) when[n.item_id] = n.created_at;
            if (n.item_id && !n.read_at && n.kind === "edited" && n.change_note) {
                const set = changed[n.item_id] = changed[n.item_id] || [];
                n.change_note.split("、").forEach((f) => {
                    if (!set.includes(f)) set.push(f);
                });
            }
        });
        return noticeFlat.map(decorate).filter((r) => (r.canManage || r.isMine) && r.item.id in when).map((r) => ({ ...r, notice: true, changedFields: changed[r.item.id] || [] })).sort((x, y) => String(when[y.item.id] || "").localeCompare(String(when[x.item.id] || "")));
    }, [noticeFlat, notes, me, peopleMap, now]);
    const dateMulti = useMemo(() => [flat, subFlat, searchFlat, searchSubFlat, noticeFlat].some((l) => l.some((r) => r.item.start_date !== r.item.end_date)), [flat, subFlat, searchFlat, searchSubFlat, noticeFlat]);
    const colCtx = { dateMulti };
    // 清單的「場地」欄：一次查出這些工作的預約狀態
    const venueKey = useMemo(() => [...new Set([flat, searchFlat, noticeFlat].flatMap((l) => l.map((r) => r.item.id)))].sort().join(","), [flat, searchFlat, noticeFlat]);
    useEffect(() => {
        if (!me || !venueKey) return;
        let alive = true;
        (async () => {
            const ids = venueKey.split(",");
            const m = {};
            for (let i = 0; i < ids.length; i += 400) {
                const { data, error } = await supabase.rpc("work_venue_summary", { p_ids: ids.slice(i, i + 400) });
                if (error) return;
                (data || []).forEach((x) => {
                    m[x.item_id] = x;
                });
            }
            if (alive) setVenueMap(m);
        })();
        return () => {
            alive = false;
        };
    }, [venueKey, flat, searchFlat, me]);
    const normOrder = (o) => {
        const ids = COLS.map((c) => c.id);
        const out = [];
        (o || []).forEach((id) => {
            if (ids.includes(id) && !out.includes(id)) out.push(id);
        });
        ids.forEach((id) => {
            if (!out.includes(id)) out.push(id);
        });
        return out;
    };
    const orderedCols = normOrder(colOrder).map((id) => COLS.find((c) => c.id === id));
    const visibleCols = orderedCols.filter((c) => c.locked || !hiddenCols.includes(c.id));
    const reorderCol = (from, to) => setColOrder((o0) => {
        const base = normOrder(o0);
        const a = base.indexOf(from), b = base.indexOf(to);
        if (a < 0 || b < 0 || a === b) return o0;
        const n = [...base];
        n.splice(a, 1);
        n.splice(b, 0, from);
        try {
            localStorage.setItem("tbcWorkColOrder", JSON.stringify(n));
        } catch (e) {
        }
        return n;
    });
    const colDragProps = (c) => {
        const vi = (id) => visibleCols.findIndex((x) => x.id === id);
        const showMark = colDrag && colOver === c.id && colDrag !== c.id;
        return {
            draggable: true,
            onDragStart: (e) => {
                setColDrag(c.id);
                try {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", c.id);
                } catch (x) {
                }
            },
            onDragOver: (e) => {
                if (colDrag) {
                    e.preventDefault();
                    if (colOver !== c.id) setColOver(c.id);
                }
            },
            onDrop: (e) => {
                e.preventDefault();
                if (colDrag && colDrag !== c.id) reorderCol(colDrag, c.id);
                setColDrag(null);
                setColOver(null);
            },
            onDragEnd: () => {
                setColDrag(null);
                setColOver(null);
            },
            style: showMark ? { position: "relative", boxShadow: `inset ${vi(colDrag) < vi(c.id) ? "-3px" : "3px"} 0 0 #6366f1`, background: "#e0e7ff" } : { position: "relative" },
            title: c.sortable ? "點擊排序・拖曳移動" : "拖曳調整欄位順序"
        };
    };
    const colMin = (c) => colWidths[c.id] ? colWidths[c.id] : typeof c.min === "function" ? c.min(fs, colCtx) : c.min;
    // 欄位最小可縮到的寬度：固定欄縮到 75%，工作摘要/備註有自己的下限
    const colFloor = (c) => c.floor && !colWidths[c.id] ? c.floor : Math.floor(colMin(c) * 0.75);
    const colW = (c) => {
        if (colWidths[c.id]) return `minmax(${colFloor(c)}px,${colWidths[c.id]}px)`;
        if (typeof c.w === "function") return `minmax(${colFloor(c)}px,${c.w(fs, colCtx)})`;
        return c.w;
    };
    const tpl = `56px ${visibleCols.map(colW).join(" ")}`;
    const listMinWidth = 56 + visibleCols.reduce((n, c) => n + colFloor(c), 0) + 16;
    const saveItem = (row, patch, okText) => act(() => {
        const it = { ...row.item, ...patch };
        return call("work_update_routine", {
            p_item_id: it.id,
            p_title: it.title,
            p_start_date: it.start_date,
            p_start_time: it.start_time || null,
            p_end_date: it.end_date,
            p_end_time: it.end_time || null,
            p_priority: it.priority || "normal",
            p_note: it.note || null,
            p_meeting_flag: null
        });
    }, okText || (row.canManage ? void 0 : "資料更新，通知派工者"));
    const saveDates = (row, s, e) => {
        if (!s || !e) {
            showMessage("error", "日期必填");
            return;
        }
        let ns = s, ne = e;
        if (s !== row.item.start_date && e === row.item.end_date) ne = addDays(s, diffDays(row.item.end_date, row.item.start_date));
        if (ne < ns) {
            showMessage("error", "結束日期不能早於開始日期");
            return;
        }
        const leaves = !(ns <= range.end && ne >= range.start);
        return saveItem(
            row,
            ns !== ne ? { start_date: ns, end_date: ne, start_time: null, end_time: null } : { start_date: ns, end_date: ne },
            leaves ? `工作移至 ${mdLabel(ns)}` : null
        );
    };
    const saveTimes = (row, s, e) => {
        const pb = timeProblem(s, e, row.item.start_date === row.item.end_date);
        if (pb) {
            showMessage("error", pb);
            return;
        }
        return saveItem(row, { start_time: s || null, end_time: e || null });
    };
    const doerOptions = (curIds) => {
        const seen = new Set();
        const out = [];
        const add = (id, name) => {
            if (id && !seen.has(id)) {
                seen.add(id);
                out.push({ id, label: id === me ? "我" : name });
            }
        };
        if (me) add(me, "我");
        people.filter((p) => LISTED_ROLES.includes(p.role)).forEach((p) => add(p.member_id, p.name));
        (curIds || []).forEach((id) => add(id, peopleMap[id] && peopleMap[id].name || "—"));
        return out;
    };
    const saveDoers = (row, ids) => {
        if (ids.length === 0) {
            showMessage("error", "選擇執行者");
            return;
        }
        return act(() => call("work_set_assignees", { p_item_id: row.item.id, p_member_ids: ids }), row.canManage ? "已更新" : "資料更新，通知派工者");
    };
    const saveTitle = (row, v) => {
        if (!v) {
            showMessage("error", "工作摘要不能空白");
            return;
        }
        return saveItem(row, { title: v });
    };
    const completeRow = (row) => act(() => call("work_complete", { p_item_id: row.item.id, p_note: null }), "已完成");
    const setStatus = (row, st) => act(
        () => call("work_set_status", { p_item_id: row.item.id, p_status: st }),
        st === "done" && row.item.creator_member_id !== me ? "完成回報，等待派工者確認" : "已更新"
    );
    const confirmRow = (row) => act(() => call("work_confirm", { p_assignee_id: row.a.id }), "已完成");
    const [returnInfo, setReturnInfo] = useState(null);
    const [returnTarget, setReturnTarget] = useState(null);
    const [returnText, setReturnText] = useState("");
    const returnRow = (row) => {
        setReturnText("");
        setReturnTarget(row);
    };
    const doReturn = async () => {
        const row = returnTarget;
        setReturnTarget(null);
        await act(() => call("work_return", { p_assignee_id: row.a.id, p_note: returnText.trim() || null }), "已退回");
    };
    const moveRow = (row, where) => act(() => call("work_move", { p_item_id: row.item.id, p_where: where }));
    const copyRow = (row) => act(() => call("work_copy", { p_item_id: row.item.id }), "複製成功");
    const deleteRow = (row) => setConfirmAction({
        title: "確定刪除？",
        confirmText: "刪除",
        onConfirm: async () => {
            setConfirmAction(null);
            await act(
                () => call("work_delete", { p_item_id: row.item.id }),
                (r) => r === "canceled" ? "刪除資料，保留歷史紀錄" : "已刪除"
            );
        }
    });
    const quickAdd = async () => {
        const t = quickTitle.trim();
        if (!t || busy) return;
        setBusy(true);
        const d = quickDate || today;
        const r = await act(() => call("work_create_routine", { p_title: t, p_start_date: d, p_end_date: d }));
        setBusy(false);
        if (r) {
            setQuickTitle("");
            const inRange = d <= range.end && d >= range.start;
            showMessage("success", inRange ? "已新增" : `已新增到 ${mdLabel(d)}（可切換選項查詢）`);
        }
    };
    // ---- 場地預約（共用場地預約的「新增預約」視窗；資料庫寫入走 work_set_venue / work_clear_venue）----
    const rpcSetVenue = async (itemId, f, pub) => {
        const { data, error } = await supabase.rpc("work_set_venue", {
            p_item: itemId,
            p_space: f.space_id,
            p_title: f.title,
            p_date: f.dates ? f.dates[0] : f.date,
            p_start: f.start_time,
            p_end: f.end_time,
            p_org: f.org_unit || null,
            p_contact: f.contact_name || null,
            p_phone: f.contact_phone || null,
            p_note: f.note || null,
            p_public: !!pub
        });
        if (error) throw new Error(friendlyError(error));
        return data && data.status;
    };
    const venueDoneText = (st) => st === "approved" ? "場地已預約" : "場地預約審核中";
    // 新增工作之後，接著送出場地預約；失敗時工作仍保留
    const bookCreated = async (itemId, f, pub, base) => {
        try {
            const st = await rpcSetVenue(itemId, f, pub);
            await loadData(true);
            showMessage("success", `${base}，${venueDoneText(st)}`);
        } catch (e) {
            await loadData(true);
            showMessage("error", `${base}，但場地預約失敗：${e.message}`);
        }
    };
    const venueApi = useMemo(() => ({
        listBookings: async (from) => {
            const { data, error } = await supabase.rpc("work_venue_day", { p_date: from });
            if (error) throw new Error(friendlyError(error));
            return data || [];
        },
        checkConflicts: async (spaceId, dates, start, end) => {
            const { data, error } = await supabase.rpc("venue_check_conflicts", { p_space_id: spaceId, p_dates: dates, p_start_time: start, p_end_time: end });
            if (error) throw new Error(friendlyError(error));
            return data || [];
        },
        submitRequest: (f) => venueSubmitRef.current(f),
        updateBooking: (id, f) => venueSubmitRef.current({ ...f, dates: [f.date] })
    }), []);
    // 新增表單裡按「場地預約」：只記下選擇，不寫資料庫
    const openStageVenue = (o) => {
        const dur = o.duration || 0;
        venueSubmitRef.current = async (f) => {
            o.apply(f);
            return { created: 1 };
        };
        venueSavedRef.current = false;
        setVenueDlg({ kind: "stage", date: o.date, start: o.start || void 0, duration: dur > 0 ? dur : void 0, title: o.title, cur: o.current });
    };
    // 點清單的「場地」欄
    const openVenueCell = async (r) => {
        const it = r.item;
        const info = venueMap[it.id];
        if (!r.canManage) return;
        if (!info) {
            if (it.start_date !== it.end_date) return showMessage("error", "場地預約限單日");
            if (it.start_date < today) return showMessage("error", "已過去的工作不能預約場地");
            beginVenueSet(r, null, null);
            return;
        }
        let detail = null;
        try {
            const { data } = await supabase.rpc("work_venue_info", { p_item: it.id });
            detail = data && data[0] || null;
        } catch (e) {
        }
        setVenuePanel({ row: r, info, detail });
    };
    // detail：退回後「重新預約」時，帶入上次填的資料；panel：編輯視窗沒存檔就關閉時，回到小面板
    const beginVenueSet = (r, detail, panel, editing) => {
        const it = r.item;
        venueSubmitRef.current = async (f) => {
            const st = await rpcSetVenue(it.id, f, editing ? detail && detail.is_public : it.is_public);
            await loadData(true);
            showMessage("success", `${venueDoneText(st)}，日期、時間已更新`);
            venueSavedRef.current = true;
            return { created: 1 };
        };
        venueSavedRef.current = false;
        setVenueDlg({ kind: editing ? "edit" : "new", row: r, detail, panel });
    };
    const closeVenueDlg = () => {
        const d = venueDlg;
        const saved = venueSavedRef.current;
        venueSavedRef.current = false;
        setVenueDlg(null);
        if (d && d.kind === "edit" && !saved && d.panel) setVenuePanel(d.panel);
    };
    const deleteVenue = (r) => {
        setVenuePanel(null);
        setConfirmAction({
            title: "確定刪除？",
            confirmText: "刪除",
            onConfirm: async () => {
                setConfirmAction(null);
                try {
                    const { error } = await supabase.rpc("work_clear_venue", { p_item: r.item.id });
                    if (error) throw error;
                    await loadData(true);
                    showMessage("success", "已刪除場地預約");
                } catch (e) {
                    showMessage("error", friendlyError(e));
                }
            }
        });
    };
    const submitModal = async (p) => {
        setBusy(true);
        let ok;
        if (modal.mode === "editRule") {
            ok = await act(() => call("work_update_rule", {
                p_rule_id: modal.rule.id,
                p_title: p.title,
                p_freq: p.repeat,
                p_weekdays_only: p.weekdaysOnly,
                p_week_days: p.weekDays,
                p_month_day: p.monthDay,
                p_month_last_day: p.monthLast,
                p_start_date: p.startDate,
                p_until_date: p.untilDate,
                p_start_time: p.startTime,
                p_end_time: p.endTime,
                p_priority: p.priority,
                p_note: p.note,
                p_meeting_flag: null,
                p_is_active: p.isActive,
                ...p.skipWeeks && p.skipWeeks.length || modal.rule.skip_weeks && modal.rule.skip_weeks.length ? { p_skip_weeks: p.skipWeeks || [] } : {}
            }), "週期工作設定完成");
            if (ok !== void 0) await loadRules();
        } else if (p.repeat === "none" && p.assigneeIds && (modal.parent || !(p.assigneeIds.length === 1 && p.assigneeIds[0] === me && p.dispatcherId === me))) {
            const others = p.assigneeIds.some((id) => id !== me);
            ok = await act(() => call("work_assign_create", {
                p_title: p.title,
                p_assignee_ids: p.assigneeIds,
                p_start_date: p.startDate,
                p_start_time: p.startTime,
                p_end_date: p.endDate,
                p_end_time: p.endTime,
                p_priority: p.priority,
                p_note: p.note,
                p_dispatcher_id: p.dispatcherId,
                p_parent_id: modal.parent ? modal.parent.id : null,
                p_venue_space_id: p.venueSpaceId || null,
                p_is_public: !!p.isPublic
            }), others ? "派工完成，送出提醒" : modal.parent ? "子工作已新增" : "已新增");
            if (ok !== void 0 && modal.parent) setExpanded((e0) => new Set(e0).add(modal.parent.id));
            if (ok && p.venue) await bookCreated(ok, p.venue, p.isPublic, others ? "派工完成，送出提醒" : "已新增");
        } else if (p.repeat === "none") {
            ok = await act(() => call("work_create_routine", {
                p_title: p.title,
                p_start_date: p.startDate,
                p_start_time: p.startTime,
                p_end_date: p.endDate,
                p_end_time: p.endTime,
                p_priority: p.priority,
                p_note: p.note,
                p_meeting_flag: null,
                p_venue_space_id: p.venueSpaceId || null,
                p_is_public: !!p.isPublic
            }), "已新增");
            if (ok && p.venue) await bookCreated(ok, p.venue, p.isPublic, "已新增");
        } else {
            ok = await act(() => call("work_create_rule", {
                p_title: p.title,
                p_freq: p.repeat,
                p_weekdays_only: p.weekdaysOnly,
                p_week_days: p.weekDays,
                p_month_day: p.monthDay,
                p_month_last_day: p.monthLast,
                p_start_date: p.startDate,
                p_until_date: p.untilDate,
                p_start_time: p.startTime,
                p_end_time: p.endTime,
                p_priority: p.priority,
                p_note: p.note,
                p_meeting_flag: null,
                ...p.skipWeeks && p.skipWeeks.length ? { p_skip_weeks: p.skipWeeks } : {}
            }), "週期工作設定完成，凌晨自動建立");
        }
        setBusy(false);
        if (ok !== void 0) setModal(null);
    };
    const loadRules = async () => {
        try {
            const { data, error } = await supabase.from("work_recurring_rules").select("*").eq("creator_member_id", me).order("created_at");
            if (error) throw error;
            setRules(data || []);
        } catch (e) {
            showMessage("error", "讀取週期工作失敗：" + friendlyError(e));
        }
    };
    const loadNotes = async () => {
        try {
            const l = await call("work_notifications_list") || [];
            setNotes(l);
            return l;
        } catch (e) {
            return [];
        }
    };
    useEffect(() => {
        if (!me) return void 0;
        loadNotes();
        // 分頁沒在看：不每分鐘查通知；切回來立刻查一次，再繼續計時
        let t = null;
        const stop = () => { if (t) { clearInterval(t); t = null; } };
        const start = () => { stop(); t = setInterval(loadNotes, 6e4); };
        const onVis = () => {
            if (document.hidden) stop();
            else { loadNotes(); start(); }
        };
        if (!document.hidden) start();
        document.addEventListener("visibilitychange", onVis);
        return () => { stop(); document.removeEventListener("visibilitychange", onVis); };
    }, [me]);
    const unreadNotes = notes.filter((n) => !n.read_at);
    const unread = new Set(unreadNotes.map((n) => n.item_id || n.id)).size;
    // 把未讀通知數也顯示在左邊導覽列「工作日誌」的圖示上（子頁代號用空字串＝整個模組）
    useEffect(() => {
        if (setBadge) setBadge("", { n: unread, red: true });
    }, [unread, setBadge]);
    const markAllRead = async () => {
        try {
            await call("work_notifications_read", { p_ids: null });
            await loadNotes();
        } catch (e) {
        }
    };
    const loadNoticeItems = async (list) => {
        const ids = [...new Set((list || notes).filter((n) => !n.read_at).map((n) => n.item_id).filter(Boolean))];
        if (!ids.length) {
            setNoticeFlat([]);
            return;
        }
        try {
            const { data, error } = await supabase.from("work_items").select("*, work_assignees(*)").in("id", ids).is("canceled_at", null);
            if (error) throw error;
            const rows = [];
            for (const it of data || []) {
                const { work_assignees: as, ...item } = it;
                for (const asg of as || []) rows.push({ key: asg.id, item: { ...item, assigneeCount: (as || []).length, assigneeIds: (as || []).map((x) => x.member_id) }, a: asg });
            }
            setNoticeFlat(rows);
        } catch (e) {
            showMessage("error", "讀取提醒失敗：" + friendlyError(e));
        }
    };
    const goView = async (v) => {
        const was = viewRef.current;
        viewRef.current = v;
        setViewWho(v);
        if (v === "notice") {
            const l = await loadNotes();
            await loadNoticeItems(l);
        } else if (was === "notice") await markAllRead();
    };
    const openRules = async () => {
        setRulesOpen(true);
        await loadRules();
    };
    useEffect(() => {
        if (!modal && backToRules.current) {
            backToRules.current = false;
            openRules();
        }
    }, [modal]);
    const toggleRule = async (r) => {
        const ok = await act(() => call("work_update_rule", {
            p_rule_id: r.id,
            p_title: r.title,
            p_freq: r.freq,
            p_weekdays_only: r.weekdays_only,
            p_week_days: r.week_days,
            p_month_day: r.month_day,
            p_month_last_day: r.month_last_day,
            p_start_date: r.start_date,
            p_until_date: r.until_date,
            p_start_time: r.start_time,
            p_end_time: r.end_time,
            p_priority: r.priority,
            p_note: r.note,
            p_meeting_flag: null,
            p_is_active: !r.is_active,
            ...r.skip_weeks && r.skip_weeks.length ? { p_skip_weeks: r.skip_weeks } : {}
        }), r.is_active ? "已暫停" : "已啟用");
        if (ok !== void 0) await loadRules();
    };
    const deleteRule = (r) => setConfirmAction({
        title: "確定刪除？",
        confirmText: "刪除",
        onConfirm: async () => {
            setConfirmAction(null);
            const ok = await act(() => call("work_delete_rule", { p_rule_id: r.id }), "週期工作已刪除");
            if (ok !== void 0) await loadRules();
        }
    });
    const onDropOn = async (g, targetRow) => {
        const d = drag;
        setDrag(null);
        setOverKey(null);
        setDragReady(null);
        if (!d || d.date !== g.date || d.key === targetRow.key) return;
        const movable = g.rows.filter((r) => !r.overdue);
        const from = movable.findIndex((r) => r.key === d.key);
        const to = movable.findIndex((r) => r.key === targetRow.key);
        const dragged = g.rows.find((r) => r.key === d.key);
        if (!dragged || from < 0 || to < 0) return;
        await act(() => call("work_move_to", { p_item_id: dragged.item.id, p_target_item_id: targetRow.item.id, p_after: from < to }));
    };
    const segBox = "flex items-center bg-white p-1 rounded-full shrink-0";
    const navBtn = (open) => `px-3 py-1 text-[0.9em] font-medium whitespace-nowrap border-b transition-colors text-slate-900 group-hover/nav:text-[#c4c4c4] hover:!text-slate-900 ${open ? "border-slate-900" : "border-transparent hover:border-slate-900"}`;
    const segBtn = (on) => `h-8 px-4 rounded-full text-[0.8em] font-medium transition-all duration-200 whitespace-nowrap flex items-center gap-1.5 ${on ? "bg-slate-100 text-indigo-600" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}`;
    const menuRow = menu ? [...overdueRows, ...holdRows, ...groups.flatMap((g) => g.rows), ...noticeRows, ...Object.values(subMap).flat()].find((r) => r.key === menu.key) : null;
    const menuItemId = menuRow ? menuRow.item.id : null;
    useEffect(() => {
        setMenuPub(null);
        if (!menuItemId) return;
        let dead = false;
        supabase.rpc("work_get_public", { p_item: menuItemId }).then(({ data, error }) => {
            if (!dead && !error) setMenuPub(!!data);
        });
        return () => { dead = true; };
    }, [menuItemId]);
    const togglePublic = async () => {
        if (menuPub === null || !menuItemId) return;
        const next = !menuPub;
        setMenuPub(next);
        try {
            await call("work_set_public", { p_item: menuItemId, p_public: next });
            showMessage("success", next ? "已設為公開" : "已取消公開");
        } catch (e) {
            setMenuPub(!next);
            showMessage("error", friendlyError(e));
        }
    };
    const menuGroup = menuRow ? groups.find((g) => g.rows.some((r) => r.key === menuRow.key)) : null;
    const renderRow = (r, g) => {
        const red = (f) => !!(r.notice && r.changedFields && r.changedFields.includes(f));
        const canEdit = r.canManage || r.isMine && unlocked.has(r.item.id);
        const canMoveRow = r.isMine && r.isRoutine;
        const movable = g ? g.rows.filter((x) => !x.overdue) : [];
        const canDrag = !!g && g.canMove && canMoveRow && !r.overdue;
        const isOver = overKey === r.key && drag && drag.key !== r.key;
        const dim = r.done || r.skipped;
        const cell = (c) => {
            switch (c.id) {
                case "title":
                    return (
                        <div key={c.id} className="min-w-0 w-full flex items-start gap-1.5">
                            {!r.item.parent_id && (subMap[r.item.id] || []).length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setExpanded((e0) => {
                                        const n = new Set(e0);
                                        if (n.has(r.item.id)) n.delete(r.item.id);
                                        else n.add(r.item.id);
                                        return n;
                                    })}
                                    aria-label={expanded.has(r.item.id) ? "收合子工作" : "展開子工作"}
                                    className="tbc-expand mt-0.5 shrink-0 inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-slate-500 hover:bg-slate-100"
                                >
                                    {expanded.has(r.item.id) ? <ChevronDown size={ic} /> : <ChevronRight size={ic} />}
                                    <span className="text-[0.75em] px-1.5 rounded bg-slate-100 text-slate-600">
                                        {new Set(subMap[r.item.id].map((x) => x.item.id)).size}
                                    </span>
                                </button>
                            )}
                            <div className="flex items-center gap-1 pt-1 shrink-0">
                                {r.a.status === "pending" && r.a.return_note && (
                                    <button
                                        type="button"
                                        onClick={() => setReturnInfo(r)}
                                        className="tbc-return-tag inline-flex items-center gap-0.5 text-[0.7em] px-1.5 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-700 font-bold hover:brightness-95 cursor-pointer whitespace-nowrap"
                                    >
                                        <RotateCcw size={Math.round(fs * 0.8)} />
                                        退回
                                    </button>
                                )}
                                {r.isRecurring && (
                                    <span title="週期性工作，自動產生" className="inline-flex items-center self-center text-slate-400">
                                        <CycleIcon className="block" size={Math.round(fs * 0.95)} />
                                    </span>
                                )}
                                {r.overdue && (
                                    <span
                                        className="inline-flex items-center gap-0.5 text-[0.7em] px-1.5 py-0.5 rounded border border-red-100 bg-red-50 text-red-600 font-bold"
                                    >
                                        <AlertTriangle size={Math.round(fs * 0.8)} />
                                        {" 逾期"}
                                    </span>
                                )}
                            </div>
                            <div className="min-w-0 flex-1">
                                <EditableText
                                    value={r.item.title}
                                    placeholder="工作摘要"
                                    canEdit={canEdit}
                                    onSave={(v) => saveTitle(r, v)}
                                    className={`font-medium ${dim ? "text-slate-400 line-through" : r.overdue || red("工作摘要") ? "text-red-600" : "text-slate-900"}`}
                                />
                            </div>
                        </div>
                    );
                case "who":
                    return (
                        <div key={c.id} className="min-w-0">
                            <PersonTag person={r.dispatcher} size={ic} />
                        </div>
                    );
                case "doer":
                    return (
                        <div key={c.id} className={`min-w-0 ${red("執行") ? RED : ""}`}>
                            <DoerEditor
                                canEdit={canEdit}
                                options={doerOptions(r.item.assigneeIds)}
                                ids={r.item.assigneeIds || [r.a.member_id]}
                                onSave={(ids2) => saveDoers(r, ids2)}
                            >
                                <PersonTag person={r.person} size={ic} />
                            </DoerEditor>
                        </div>
                    );
                case "date": {
                    const multi = r.item.start_date !== r.item.end_date;
                    return (
                        <div
                            key={c.id}
                            className={`min-w-0 ${r.overdue || red("日期") ? "text-red-600" : "text-slate-700"} ${red("日期") ? RED : ""}`}
                        >
                            <EditableRange
                                type="date"
                                a={r.item.start_date}
                                b={r.item.end_date}
                                canEdit={canEdit}
                                onSave={(s, e) => saveDates(r, s, e)}
                            >
                                {multi ? `${mdLabel(r.item.start_date)} → ${mdLabel(r.item.end_date)}` : mdLabel(r.item.start_date)}
                            </EditableRange>
                        </div>
                    );
                }
                case "time": {
                    const s = hhmm(r.item.start_time), e = hhmm(r.item.end_time);
                    return (
                        <div
                            key={c.id}
                            className={`min-w-0 text-slate-700 ${red("時間") ? RED : ""}`}
                        >
                            <EditableRange
                                type="time"
                                a={s}
                                b={e}
                                canEdit={canEdit && r.item.start_date === r.item.end_date}
                                onSave={(a2, b2) => saveTimes(r, a2, b2)}
                                validate={(a2, b2) => timeProblem(a2, b2, r.item.start_date === r.item.end_date)}
                            >
                                {s || e ? `${s || "—"} ~ ${e || "—"}` : (
                                    <span className="text-slate-300">
                                        {canEdit && r.item.start_date === r.item.end_date ? "時間設定" : ""}
                                    </span>
                                )}
                            </EditableRange>
                        </div>
                    );
                }
                case "hours":
                    return (
                        <div
                            key={c.id}
                            className={`text-slate-500 text-[0.9em] ${red("時間") ? RED : ""}`}
                        >
                            {hoursOf(r.item) || ""}
                        </div>
                    );
                case "priority":
                    return (
                        <div key={c.id} className={red("優先順序") ? RED : ""}>
                            <button
                                type="button"
                                disabled={!canEdit}
                                onClick={() => saveItem(r, { priority: PRIORITY_NEXT[r.item.priority] || "normal" })}
                                title={canEdit ? "點選切換" : ""}
                                className={`tbc-prio text-[0.75em] px-2 py-0.5 rounded border font-bold ${PRIORITY_TONE[r.item.priority] || PRIORITY_TONE.normal} ${canEdit ? "hover:brightness-95 cursor-pointer" : "cursor-default"}`}
                            >
                                {PRIORITY_LABEL[r.item.priority] || "普通"}
                            </button>
                        </div>
                    );
                case "venue": {
                    if (r.item.parent_id) return <div key={c.id} className="text-slate-300">{"—"}</div>;
                    const vi = venueMap[r.item.id];
                    const base = "max-w-full truncate rounded px-1.5 py-0.5 text-[0.92em] transition-colors";
                    if (!vi) {
                        return r.canManage ? (
                            <div key={c.id} className="min-w-0 w-full">
                                <button type="button" onClick={() => openVenueCell(r)} className="block w-full text-center text-slate-300 cursor-pointer hover:bg-slate-100/80 rounded px-1.5 py-1 -mx-1.5 min-h-[1.9em] break-words">
                                    {"場地預約"}
                                </button>
                            </div>
                        ) : <div key={c.id} />;
                    }
                    const tone = vi.status === "pending" ? "text-amber-700 bg-amber-50" : vi.status === "rejected" ? "text-red-600 bg-red-50" : "text-slate-800 hover:bg-slate-100";
                    return (
                        <div key={c.id} className="min-w-0 max-w-full">
                            <button type="button" disabled={!r.canManage} onClick={() => openVenueCell(r)} title={vi.space_name} className={`${base} ${tone} ${r.canManage ? "cursor-pointer" : "cursor-default"}`}>
                                {vi.status === "pending" ? "審核中" : vi.status === "rejected" ? "退回" : vi.space_name}
                            </button>
                        </div>
                    );
                }
                case "note":
                    return (
                        <div key={c.id} className={`min-w-0 w-full ${red("備註") ? RED : ""}`}>
                            <EditableText
                                value={r.item.note}
                                placeholder="新增備註"
                                centerEmpty
                                canEdit={canEdit}
                                onSave={(v) => saveItem(r, { note: v || null })}
                                className="text-slate-600 text-[0.92em]"
                            />
                        </div>
                    );
                case "status": {
                    const cur = r.done ? "done" : r.awaiting ? "awaiting" : r.skipped ? "on_hold" : "pending";
                    const tone = cur === "done" ? "bg-emerald-50 border-emerald-200 text-emerald-700" : cur === "awaiting" ? "bg-sky-50 border-sky-200 text-sky-700" : cur === "on_hold" ? "bg-amber-50 border-amber-200 text-amber-700" : "bg-slate-100 border-slate-200 text-slate-600";
                    const label = { pending: "待辦", done: "完成", on_hold: "卡住", awaiting: "待確認" }[cur];
                    if (r.awaiting && r.isCreator && !r.isMine) {
                        return (
                            <div
                                key={c.id}
                                className="flex items-center gap-1.5 tbc-review whitespace-nowrap"
                            >
                                <button
                                    type="button"
                                    onClick={() => confirmRow(r)}
                                    className="h-8 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[0.85em] font-medium transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                >
                                    確認
                                </button>
                                <button
                                    type="button"
                                    onClick={() => returnRow(r)}
                                    className="h-8 px-2.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-[0.85em] font-medium transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                >
                                    退回
                                </button>
                            </div>
                        );
                    }
                    return r.isMine ? (
                        <select
                            key={c.id}
                            value={cur}
                            onChange={(e) => setStatus(r, e.target.value)}
                            aria-label="狀態"
                            title="點選項目"
                            className={`h-8 pl-3 pr-2 rounded-full border text-[0.85em] font-medium outline-none cursor-pointer text-center ${tone}`}
                        >
                            <option value="pending">
                                待辦
                            </option>
                            <option value="done">
                                完成
                            </option>
                            <option value="on_hold">
                                卡住
                            </option>
                            {cur === "awaiting" && (
                                <option value="awaiting" disabled>
                                    待確認
                                </option>
                            )}
                        </select>
                    ) : (
                        <span
                            key={c.id}
                            className={`inline-flex items-center h-8 px-3 rounded-full border text-[0.85em] font-medium ${tone}`}
                        >
                            {label}
                        </span>
                    );
                }
                default:
                    return null;
            }
        };
        return (
            <div
                key={r.key}
                draggable={canDrag && dragReady === r.key}
                onDragStart={(e) => {
                    setDrag({ key: r.key, date: g.date });
                    e.dataTransfer.effectAllowed = "move";
                    try {
                        e.dataTransfer.setData("text/plain", r.key);
                    } catch (x) {
                    }
                }}
                onDragOver={(e) => {
                    if (drag && g && drag.date === g.date && !r.overdue) {
                        e.preventDefault();
                        if (overKey !== r.key) setOverKey(r.key);
                    }
                }}
                onDrop={(e) => {
                    e.preventDefault();
                    if (g) onDropOn(g, r);
                }}
                onDragEnd={() => {
                    setDrag(null);
                    setOverKey(null);
                    setDragReady(null);
                }}
                className={`group grid items-stretch border-b border-slate-200 last:border-b-0 transition-colors
                    ${r.overdue ? "bg-red-50/40" : "hover:bg-indigo-50/30"} ${drag && drag.key === r.key ? "opacity-40" : ""}
                    ${isOver ? "ring-2 ring-inset ring-indigo-400 bg-indigo-50/60" : ""}`}
                style={{ gridTemplateColumns: tpl }}
            >
                <div className="flex items-center gap-0.5 px-2">
                    {canDrag ? (
                        <span
                            onMouseDown={() => setDragReady(r.key)}
                            onMouseUp={() => setDragReady(null)}
                            title="按住拖曳排序"
                            className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <GripVertical size={ic} />
                        </span>
                    ) : <span style={{ width: ic }} />}
                    {canEdit || r.isMine ? (
                        <button
                            onClick={(e) => {
                                const b = e.currentTarget.getBoundingClientRect();
                                setMenu({ key: r.key, x: Math.min(b.left, window.innerWidth - 220), y: Math.min(b.bottom + 4, window.innerHeight - 300) });
                            }}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="更多"
                        >
                            <MoreVertical size={ic} />
                        </button>
                    ) : <span style={{ width: ic + 8 }} />}
                </div>
                {visibleCols.map((c) => {
                    const left = c.id === "title" || c.id === "note";
                    return (
                        <div
                            key={c.id}
                            className={`min-w-0 px-2 py-2.5 border-l border-slate-200 flex items-center ${left ? "[&>*]:w-full" : "justify-center text-center"}`}
                        >
                            {cell(c)}
                        </div>
                    );
                })}
            </div>
        );
    };
    const subShown = new Set();
    const openAddSub = (r) => setModal({ mode: "create", parent: r.item, initial: { start_date: r.item.start_date, end_date: r.item.end_date } });
    const renderWithSubs = (r, g) => {
        const kids = r.item.parent_id ? [] : subMap[r.item.id] || [];
        const showSub = kids.length > 0 && expanded.has(r.item.id) && !subShown.has(r.item.id);
        if (showSub) subShown.add(r.item.id);
        return (
            <React.Fragment key={r.key}>
                {renderRow(r, g)}
                {showSub && (
                    <div
                        className="tbc-subs bg-slate-50/70 border-b border-slate-200 pl-8 pr-3 py-2"
                    >
                        <div
                            className="rounded-lg border border-slate-200 bg-white overflow-hidden"
                        >
                            <div
                                className="grid bg-slate-100 border-b border-slate-200 text-[0.85em] font-medium text-slate-700"
                                style={{ gridTemplateColumns: tpl }}
                            >
                                <span className="py-1.5" />
                                {visibleCols.map((c) => (
                                    <span
                                        key={c.id}
                                        className="py-1.5 px-2 border-l border-slate-200 text-center whitespace-nowrap"
                                    >
                                        {c.id === "title" ? "子工作" : c.label}
                                    </span>
                                ))}
                            </div>
                            {kids.map((k) => renderRow(k, null))}
                            {(r.canManage || r.isMine) && (
                                <button
                                    type="button"
                                    onClick={() => openAddSub(r)}
                                    className="tbc-add-sub w-full text-left px-4 py-2 text-[0.9em] text-slate-500 hover:text-indigo-600 hover:bg-slate-50 transition-colors"
                                >
                                    + 新增子工作
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </React.Fragment>
        );
    };
    return (
        <div
            className="flex h-full w-full bg-slate-100 overflow-hidden relative"
            style={{ fontSize: fs }}
        >
            <div
                className="flex-1 flex flex-col relative bg-slate-100 overflow-hidden animate-fade-in min-w-0"
            >
                <div
                    className="bg-slate-100 px-6 py-4 flex justify-between items-center gap-4 shrink-0 z-20"
                >
                    <div className="flex items-center gap-4 min-w-0">
                        <h1
                            className="font-semibold text-slate-900 shrink-0"
                            style={{ fontSize: fs * 1.45 }}
                        >
                            工作日誌
                        </h1>
                        <label
                            className="flex items-center gap-2 h-11 w-64 px-4 rounded-full bg-white focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/40 transition-colors"
                        >
                            <Search size={16} className="text-slate-400 shrink-0" />
                            <input
                                type="text"
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Escape") setSearchText("");
                                }}
                                aria-label="搜尋"
                                className="flex-1 min-w-0 bg-transparent outline-none text-[0.9em] text-slate-900 placeholder:text-slate-400"
                            />
                            {searchText && (
                                <button
                                    type="button"
                                    onClick={() => setSearchText("")}
                                    title="清除搜尋"
                                    aria-label="清除搜尋"
                                    className="text-slate-400 hover:text-slate-700"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </label>
                    </div>
                    <div className="flex items-center gap-6 shrink-0">
                        <div className="group/nav flex items-center">
                            <button onClick={() => setModal({ mode: "create" })} className={navBtn(false)}>
                                新增
                            </button>
                            <button onClick={openRules} className={navBtn(false)}>
                                週期工作
                            </button>
                            <div className="relative">
                                <button onClick={() => setColMenuOpen((v) => !v)} className={navBtn(colMenuOpen)}>
                                    隱藏
                                </button>
                                {colMenuOpen && (
                                    <>
                                        <div className="fixed inset-0 z-30" onClick={() => setColMenuOpen(false)} />
                                        <div
                                            className="absolute right-0 top-full mt-2 z-40 w-52 bg-white rounded-xl shadow-hover-soft border border-slate-100 p-2 animate-fade-in"
                                        >
                                            {COLS.filter((c) => !c.locked).map((c) => (
                                                <label
                                                    key={c.id}
                                                    className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-[0.9em] select-none ${c.locked ? "text-slate-300" : "text-slate-700 hover:bg-slate-50 cursor-pointer"}`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        disabled={c.locked}
                                                        checked={c.locked || !hiddenCols.includes(c.id)}
                                                        onChange={() => toggleCol(c.id)}
                                                        className="accent-indigo-600"
                                                    />
                                                    {c.label}
                                                    {c.locked && <Lock size={11} />}
                                                </label>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                const i = FONTS.findIndex((f) => f.id === fontKey);
                                pickFont(FONTS[(i + 1) % FONTS.length].id);
                            }}
                            aria-label={FONT_NAME[fontKey] || "標準"}
                            title={FONT_NAME[fontKey] || "標準"}
                            className="h-10 w-12 rounded-lg font-medium flex items-center justify-center bg-white text-slate-900 shrink-0"
                            style={{ fontSize: 15 }}
                        >
                            {FONT_LABEL[fontKey] || "A"}
                        </button>
                    </div>
                </div>
                {accessError ? (
                    <div className="flex-1 flex items-center justify-center p-6">
                        <div
                            className="bg-white rounded-2xl shadow-soft border border-slate-100 p-10 text-center max-w-md"
                        >
                            <div
                                className="w-16 h-16 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-5"
                            >
                                <Lock size={30} />
                            </div>
                            <h3 className="text-xl font-bold text-slate-900 mb-2">
                                無法使用工作日誌
                            </h3>
                            <p className="text-slate-500 font-normal">
                                {accessError}
                            </p>
                            <p className="text-slate-400 text-[0.85em] mt-3">
                                工作日誌只開放給牧者、行政與管理員。
                            </p>
                        </div>
                    </div>
                ) : (
                    <>
                        <div
                            className="px-6 pt-4 pb-2 bg-slate-100 relative z-[15] shrink-0 space-y-3"
                        >
                            <div className="flex items-center gap-3 flex-wrap">
                                {(unread > 0 || viewWho === "notice") && (
                                    <button
                                        onClick={() => goView("notice")}
                                        aria-label="提醒"
                                        title="提醒"
                                        className={`tbc-bell relative h-11 w-11 rounded-full flex items-center justify-center transition-colors ${viewWho === "notice" ? "bg-white text-indigo-600 ring-1 ring-indigo-200" : "bg-white hover:bg-slate-200/70 text-slate-600"}`}
                                    >
                                        <Bell size={18} />
                                        {unread > 0 && (
                                            <span
                                                className="tbc-bell-count absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[11px] leading-[18px] text-center font-bold"
                                            >
                                                {unread}
                                            </span>
                                        )}
                                    </button>
                                )}
                                <div className={segBox}>
                                    <button onClick={() => goView("mine")} className={segBtn(viewWho === "mine")}>
                                        我的
                                    </button>
                                    <button onClick={() => goView("tome")} className={segBtn(viewWho === "tome")}>
                                        派工給我
                                    </button>
                                    <button
                                        onClick={() => goView("dispatched")}
                                        className={segBtn(viewWho === "dispatched")}
                                    >
                                        我派工的
                                    </button>
                                    <button onClick={() => goView("all")} className={segBtn(viewWho === "all")}>
                                        全部
                                    </button>
                                </div>
                                {viewWho === "all" && (
                                    <div className="relative">
                                        <button
                                            onClick={() => setPeopleMenuOpen((v) => !v)}
                                            className={`${segBox} !p-1.5`}
                                        >
                                            <span className={segBtn(peopleMenuOpen)}>
                                                <Users size={14} className="text-slate-500" />
                                                人員（
                                                {selected.size}
                                                /
                                                {listedPeople.length}
                                                ）
                                            </span>
                                        </button>
                                        {peopleMenuOpen && (
                                            <>
                                                <div
                                                    className="fixed inset-0 z-30"
                                                    onClick={() => setPeopleMenuOpen(false)}
                                                />
                                                <div
                                                    className="absolute left-0 top-full mt-2 z-40 w-56 max-h-80 overflow-y-auto custom-scrollbar bg-white rounded-xl shadow-hover-soft border border-slate-100 p-2 animate-fade-in"
                                                >
                                                    <div className="flex gap-4 px-2 pb-2 mb-1 border-b border-slate-100">
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelected(new Set(listedPeople.map((p) => p.member_id)))}
                                                            className="text-[0.9em] text-indigo-600 hover:underline"
                                                        >
                                                            全選
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelected(new Set())}
                                                            className="text-[0.9em] text-indigo-600 hover:underline"
                                                        >
                                                            取消
                                                        </button>
                                                    </div>
                                                    {listedPeople.map((p) => (
                                                        <label
                                                            key={p.member_id}
                                                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-[0.9em] select-none text-slate-700 hover:bg-slate-50 cursor-pointer"
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={selected.has(p.member_id)}
                                                                onChange={() => setSelected((s0) => {
                                                                    const n = new Set(s0);
                                                                    if (n.has(p.member_id)) n.delete(p.member_id);
                                                                    else n.add(p.member_id);
                                                                    return n;
                                                                })}
                                                                className="accent-indigo-600"
                                                            />
                                                            {p.name}
                                                        </label>
                                                    ))}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                )}
                                {viewWho !== "notice" && (
                                    <div className={segBox}>
                                        <button
                                            onClick={() => setViewRange("today")}
                                            className={segBtn(viewRange === "today")}
                                        >
                                            今日
                                        </button>
                                        <button
                                            onClick={() => setViewRange("week")}
                                            className={segBtn(viewRange === "week")}
                                        >
                                            本週
                                        </button>
                                        <button
                                            onClick={() => setViewRange("month")}
                                            className={segBtn(viewRange === "month")}
                                        >
                                            本月
                                        </button>
                                        <button
                                            onClick={() => setViewRange("custom")}
                                            className={segBtn(viewRange === "custom")}
                                        >
                                            自訂
                                        </button>
                                    </div>
                                )}
                                {viewWho !== "notice" && viewRange === "custom" && (
                                    <div className="flex items-center gap-2">
                                        <label className="flex items-center gap-2 h-11 px-4 rounded-full bg-white focus-within:ring-2 focus-within:ring-indigo-500/40">
                                            <span className="text-[0.85em] text-slate-400 shrink-0">開始</span>
                                            <input
                                                type="date"
                                                value={customStart}
                                                max={customEnd || void 0}
                                                onChange={(e) => {
                                                    const v = e.target.value;
                                                    setCustomStart(v);
                                                    if (customEnd && v > customEnd) setCustomEnd(v);
                                                }}
                                                className="bg-transparent outline-none text-[0.9em] text-slate-900"
                                            />
                                        </label>
                                        <label className="flex items-center gap-2 h-11 px-4 rounded-full bg-white focus-within:ring-2 focus-within:ring-indigo-500/40">
                                            <span className="text-[0.85em] text-slate-400 shrink-0">結束</span>
                                            <input
                                                type="date"
                                                value={customEnd}
                                                min={customStart}
                                                onChange={(e) => {
                                                    const v = e.target.value;
                                                    setCustomEnd(customStart && v < customStart ? customStart : v);
                                                }}
                                                className="bg-transparent outline-none text-[0.9em] text-slate-900"
                                            />
                                        </label>
                                        {(customStart || customEnd) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCustomStart("");
                                                    setCustomEnd("");
                                                }}
                                                title="清除日期"
                                                aria-label="清除日期"
                                                className="h-11 w-11 rounded-full bg-white flex items-center justify-center text-slate-500 hover:text-slate-900 transition-colors shrink-0"
                                            >
                                                <X size={16} />
                                            </button>
                                        )}
                                    </div>
                                )}
                                <span className="text-slate-400 text-[0.85em]">
                                    {viewWho === "notice" ? (
                                        <span>
                                            {"提醒的派工　共 "}
                                            {noticeRows.length}
                                            {" 筆"}
                                        </span>
                                    ) : (
                                        <>
                                            {!searching && (
                                                <>
                                                    {range.start === range.end ? mdLabel(range.start) : `${mdLabel(range.start)} ～ ${mdLabel(range.end)}`}
                                                    <span className="ml-3">
                                                        {"共 "}
                                                        {total}
                                                        {" 筆"}
                                                    </span>
                                                </>
                                            )}
                                        </>
                                    )}
                                </span>
                            </div>
                        </div>
                        <div className="flex-1 overflow-auto custom-scrollbar px-6 pt-2 pb-24">
                            <div className="space-y-4" style={{ minWidth: listMinWidth }}>
                                <div
                                    className="grid sticky top-0 z-10 bg-slate-100 border border-slate-300 rounded-lg overflow-hidden text-[0.85em] font-medium text-slate-700"
                                    style={{ gridTemplateColumns: tpl }}
                                >
                                    <span className="py-2" />
                                    {visibleCols.map((c) => c.sortable ? (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => clickSort(c.id)}
                                            {...colDragProps(c)}
                                            aria-sort={sort.col === c.id ? sort.dir === "asc" ? "ascending" : "descending" : "none"}
                                            className={`relative py-2 px-2 border-l border-slate-300 text-center whitespace-nowrap font-medium inline-flex items-center justify-center gap-0.5 hover:bg-slate-200/70 transition-colors ${sort.col === c.id ? "text-indigo-600" : ""}`}
                                        >
                                            {c.label}
                                            {sort.col === c.id && (sort.dir === "asc" ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                                            {resizeHandles(c)}
                                        </button>
                                    ) : (
                                        <span
                                            key={c.id}
                                            className="relative py-2 px-2 border-l border-slate-300 text-center whitespace-nowrap"
                                            {...colDragProps(c)}
                                        >
                                            {c.label}
                                            {resizeHandles(c)}
                                        </span>
                                    ))}
                                </div>
                                {viewWho === "notice" ? noticeRows.length === 0 ? (
                                    <div
                                        className="text-center py-16 text-slate-400 font-normal bg-white rounded-xl border border-dashed border-slate-200"
                                    >
                                        目前沒有提醒
                                    </div>
                                ) : (
                                    <div
                                        className="tbc-notice-list bg-white rounded-xl shadow-soft border border-slate-100 overflow-hidden"
                                    >
                                        {noticeRows.map((r) => renderWithSubs(r, null))}
                                    </div>
                                ) : (searching ? searchBusy && searchFlat.length === 0 : isLoading && flat.length === 0) ? (
                                    <div className="text-center py-20 text-slate-400 font-medium animate-pulse">
                                        {searching ? "搜尋中…" : "Loading..."}
                                    </div>
                                ) : total === 0 ? (
                                    <div
                                        className="text-center py-16 text-slate-400 font-normal bg-white rounded-xl border border-dashed border-slate-200"
                                    >
                                        {searching ? `找不到符合「${kw}」的工作` : "新增一筆工作，開始記錄"}
                                    </div>
                                ) : (
                                    <>
                                        {overdueRows.length > 0 && hx("div", { className: "bg-white rounded-xl shadow-soft border border-red-100 overflow-hidden" }, hx("button", { type: "button", onClick: () => flipOpen("tbcWorkOverdueOpen", setOverdueOpen), "aria-expanded": overdueOpen, title: overdueOpen ? "點一下收合" : "點一下展開", className: `w-full text-left px-4 py-2.5 bg-red-50 hover:bg-red-100/60 transition-colors ${overdueOpen ? "border-b" : ""} border-red-100 flex items-center gap-2 text-red-600 font-bold` }, overdueOpen ? hx(ChevronUp, { size: ic }) : hx(ChevronDown, { size: ic }), hx(AlertTriangle, { size: ic }), " 逾期未完成 ", hx("span", { className: "text-[0.8em] bg-white/80 border border-red-100 px-2 rounded-md" }, overdueRows.length)), overdueOpen && overdueRows.map((r) => renderWithSubs(r, null)))}
                                        {holdRows.length > 0 && hx("div", { className: "bg-white rounded-xl shadow-soft border border-amber-100 overflow-hidden" }, hx("button", { type: "button", onClick: () => flipOpen("tbcWorkHoldOpen", setHoldOpen), "aria-expanded": holdOpen, title: holdOpen ? "點一下收合" : "點一下展開", className: `w-full text-left px-4 py-2.5 bg-amber-50 hover:bg-amber-100/60 transition-colors ${holdOpen ? "border-b" : ""} border-amber-100 flex items-center gap-2 text-amber-700 font-bold` }, holdOpen ? hx(ChevronUp, { size: ic }) : hx(ChevronDown, { size: ic }), hx(Pause, { size: ic }), " 卡住 ", hx("span", { className: "text-[0.8em] bg-white/80 border border-amber-100 px-2 rounded-md" }, holdRows.length)), holdOpen && holdRows.map((r) => renderWithSubs(r, null)))}
                                        {groups.map((g) => {
                                            const dl = dateLabel(g.date, today);
                                            return (
                                                <div
                                                    key={g.date}
                                                    className="bg-white rounded-xl shadow-soft border border-slate-100 overflow-hidden"
                                                >
                                                    <div
                                                        className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-100 flex items-center gap-2"
                                                    >
                                                        <span
                                                            className={`font-bold ${dl.tag === "今天" ? "text-indigo-600" : "text-slate-800"}`}
                                                        >
                                                            {dl.text}
                                                        </span>
                                                    </div>
                                                    {g.rows.map((r) => renderWithSubs(r, g))}
                                                </div>
                                            );
                                        })}
                                        {searching && pages > 1 && (
                                            <div
                                                className="tbc-pager flex items-center justify-center gap-3 pt-2 text-[0.9em] text-slate-600"
                                            >
                                                <button
                                                    type="button"
                                                    aria-label="上一頁"
                                                    disabled={page <= 1}
                                                    onClick={() => setPage(Math.max(1, page - 1))}
                                                    style={{ fontSize: "1.4em" }}
                                                    className="tbc-pager-prev w-9 h-9 rounded-full leading-none hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                                >
                                                    ‹
                                                </button>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    aria-label="頁數"
                                                    value={pageText}
                                                    onChange={(e) => setPageText(e.target.value.replace(/\D/g, ""))}
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter") e.currentTarget.blur();
                                                    }}
                                                    onFocus={(e) => e.currentTarget.select()}
                                                    onBlur={() => {
                                                        const n = parseInt(pageText, 10);
                                                        const to = Number.isFinite(n) ? Math.min(pages, Math.max(1, n)) : Math.min(page, pages);
                                                        setPage(to);
                                                        setPageText(String(to));
                                                    }}
                                                    className="tbc-pager-input w-14 h-10 text-center rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-indigo-500/40"
                                                />
                                                <button
                                                    type="button"
                                                    aria-label="下一頁"
                                                    disabled={page >= pages}
                                                    onClick={() => setPage(Math.min(pages, page + 1))}
                                                    style={{ fontSize: "1.4em" }}
                                                    className="tbc-pager-next w-9 h-9 rounded-full leading-none hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                                >
                                                    ›
                                                </button>
                                                <span className="tbc-pager-info">
                                                    {"共 "}
                                                    {pages}
                                                    {" 頁"}
                                                </span>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </>
                )}
                {returnInfo && (
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
                        onClick={() => setReturnInfo(null)}
                    >
                        <div
                            className="tbc-return-info bg-white w-full max-w-md rounded-2xl shadow-hover-soft border border-slate-100 overflow-hidden animate-fade-in"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div
                                className="px-5 py-4 border-b border-slate-100 flex justify-between items-center"
                            >
                                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                    <RotateCcw size={20} className="text-amber-600" />
                                    退回原因
                                </h3>
                                <button
                                    aria-label="關閉"
                                    onClick={() => setReturnInfo(null)}
                                    className="p-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-slate-400"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="p-5 space-y-2">
                                <div className="tbc-return-title font-bold text-slate-900">
                                    工作摘要：
                                    {returnInfo.item.title}
                                </div>
                                <div className="tbc-return-reason text-slate-900 whitespace-pre-wrap">
                                    {returnInfo.a.return_note}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
                {returnTarget && (
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
                    >
                        <div
                            className="bg-white w-full max-w-md rounded-2xl shadow-hover-soft border border-slate-100 overflow-hidden animate-fade-in"
                        >
                            <div
                                className="px-5 py-4 border-b border-slate-100 flex justify-between items-center"
                            >
                                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                    <Undo2 size={20} className="text-indigo-600" />
                                    退回
                                </h3>
                                <button
                                    onClick={() => setReturnTarget(null)}
                                    className="p-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-slate-400"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="p-5 space-y-2">
                                <label className="text-xs font-medium text-slate-500">
                                    原因（選填）
                                </label>
                                <textarea
                                    autoFocus
                                    value={returnText}
                                    onChange={(e) => setReturnText(e.target.value)}
                                    rows={3}
                                    placeholder="簡要說明"
                                    className="tbc-return-text w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 outline-none text-slate-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                />
                            </div>
                            <div className="p-3 bg-white flex gap-2 border-t border-slate-100">
                                <button
                                    onClick={() => setReturnTarget(null)}
                                    className="flex-1 py-3 font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-full"
                                >
                                    取消
                                </button>
                                <button
                                    onClick={doReturn}
                                    className="tbc-return-ok flex-1 py-3 font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-full"
                                >
                                    退回
                                </button>
                            </div>
                        </div>
                    </div>
                )}
                {menu && menuRow && (
                    <>
                        <div
                            className="fixed inset-0 z-[60]"
                            onClick={() => setMenu(null)}
                            onContextMenu={(e) => {
                                e.preventDefault();
                                setMenu(null);
                            }}
                        />
                        <div
                            className="fixed z-[70] w-52 bg-white rounded-xl shadow-hover-soft border border-slate-100 p-1.5 animate-fade-in"
                            style={{ left: menu.x, top: menu.y, fontSize: fs }}
                        >
                            {(() => {
                                const movable = menuGroup ? menuGroup.rows.filter((x) => !x.overdue) : [];
                                const idx = movable.findIndex((x) => x.key === menuRow.key);
                                const canMove = !!menuGroup && menuGroup.canMove && idx >= 0;
                                const item = (Icon, text, onClick, disabled, danger) => (
                                    <button
                                        disabled={disabled}
                                        onClick={() => {
                                            setMenu(null);
                                            onClick();
                                        }}
                                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${danger ? "text-red-600 hover:bg-red-50" : "text-slate-700 hover:bg-slate-50"}`}
                                    >
                                        <Icon size={ic - 1} />
                                        {text}
                                    </button>
                                );
                                return (
                                    <>
                                        {menuRow.isMine && !menuRow.canManage && item(Pencil, "編輯", () => {
                                            setUnlocked((u) => new Set(u).add(menuRow.item.id));
                                            showMessage("success", "點選欄位修改，完成自動通知派工者");
                                        })}
                                        {!menuRow.item.parent_id && item(Plus, "新增子工作", () => openAddSub(menuRow))}
                                        {menuRow.canManage && (
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={!!menuPub}
                                                disabled={menuPub === null}
                                                onClick={togglePublic}
                                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-40"
                                            >
                                                <svg width={ic - 1} height={ic - 1} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M2 12h20" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>
                                                <span className="flex-1">公開</span>
                                                <span className={`relative inline-block w-8 h-[18px] rounded-full transition-colors ${menuPub ? "bg-indigo-500" : "bg-slate-300"}`}>
                                                    <span className={`absolute top-[2px] left-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-transform ${menuPub ? "translate-x-[14px]" : ""}`} />
                                                </span>
                                            </button>
                                        )}
                                        {menuRow.canManage && menuRow.isRoutine && item(Copy, "複製", () => copyRow(menuRow))}
                                        {menuRow.canManage && item(Trash2, "刪除", () => deleteRow(menuRow), false, true)}
                                    </>
                                );
                            })()}
                        </div>
                    </>
                )}
                {modal && (
                    <WorkModal
                        key={modal.mode + (modal.rule ? modal.rule.id : "") + (modal.parent ? modal.parent.id : "")}
                        mode={modal.mode}
                        parent={modal.parent}
                        initial={modal.rule || modal.initial}
                        presetRepeat={modal.preset}
                        today={today}
                        busy={busy}
                        onClose={() => setModal(null)}
                        onSubmit={submitModal}
                        people={people}
                        meId={me}
                        spaces={spaces}
                        onVenue={openStageVenue}
                    />
                )}
                {rulesOpen && (
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
                    >
                        <div
                            className="bg-white w-full max-w-xl max-h-[85dvh] rounded-2xl shadow-hover-soft overflow-hidden flex flex-col animate-fade-in border border-slate-100"
                        >
                            <div
                                className="px-5 py-4 border-b border-slate-100 flex justify-between items-center shrink-0"
                            >
                                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                    <CycleIcon className="text-indigo-600" size={20} />
                                    {" 我的週期工作"}
                                </h3>
                                <button
                                    onClick={() => setRulesOpen(false)}
                                    className="p-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-slate-400 transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="p-5 overflow-y-auto custom-scrollbar space-y-3 flex-1">
                                <button
                                    onClick={() => {
                                        setRulesOpen(false);
                                        setModal({ mode: "createRule", preset: "weekly" });
                                    }}
                                    className="w-full h-11 rounded-full text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center justify-center gap-1.5"
                                >
                                    <Plus size={16} />
                                    新增週期工作
                                </button>
                                {rules.length === 0 ? (
                                    <div
                                        className="text-center py-8 text-slate-400 font-normal bg-slate-50 rounded-xl border border-dashed border-slate-200"
                                    >
                                        尚未建立週期工作
                                    </div>
                                ) : rules.map((r) => (
                                    <div
                                        key={r.id}
                                        className={`flex items-center justify-between gap-3 border rounded-xl p-3 shadow-sm ${r.is_active ? "bg-white border-slate-100" : "bg-slate-50 border-dashed border-slate-200"}`}
                                    >
                                        <div className="min-w-0">
                                            <div
                                                className={`font-medium truncate ${r.is_active ? "text-slate-900" : "text-slate-400"}`}
                                            >
                                                {r.title}
                                            </div>
                                            <div className="text-[0.8em] text-slate-500 mt-0.5">
                                                {ruleSummary(r)}
                                                {r.start_time ? `　${hhmm(r.start_time)}${r.end_time ? "~" + hhmm(r.end_time) : ""}` : ""}
                                                {r.until_date ? `　到 ${mdLabel(r.until_date)}` : ""}
                                                {!r.is_active ? "　（暫停）" : ""}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                onClick={() => {
                                                    backToRules.current = true;
                                                    setRulesOpen(false);
                                                    setModal({ mode: "editRule", rule: r });
                                                }}
                                                className="p-2.5 bg-slate-50 text-slate-500 hover:bg-slate-100 rounded-lg active:scale-95 transition-colors"
                                                title="編輯"
                                            >
                                                <Pencil size={16} />
                                            </button>
                                            <button
                                                onClick={() => toggleRule(r)}
                                                className={`p-2.5 rounded-lg active:scale-95 transition-colors ${r.is_active ? "bg-emerald-50 text-emerald-600 hover:bg-emerald-100" : "bg-amber-50 text-amber-600 hover:bg-amber-100"}`}
                                                title={r.is_active ? "啟用" : "暫停"}
                                                aria-label={r.is_active ? "啟用" : "暫停"}
                                            >
                                                {r.is_active ? <Play size={16} /> : <Pause size={16} />}
                                            </button>
                                            <button
                                                onClick={() => deleteRule(r)}
                                                className="tbc-rule-del p-2.5 bg-red-50 text-red-500 hover:bg-red-100 rounded-lg active:scale-95 transition-colors"
                                                title="刪除"
                                                aria-label="刪除週期工作"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
                {confirmAction && (
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
                    >
                        <div
                            className="bg-white w-full max-w-sm rounded-2xl shadow-hover-soft flex flex-col overflow-hidden animate-fade-in border border-slate-100"
                        >
                            <div className="px-8 pt-10 pb-6 text-center">
                                <h3 className="text-xl font-bold text-slate-900">
                                    {confirmAction.title}
                                </h3>
                            </div>
                            <div className="px-3 pb-3 bg-white flex gap-2">
                                <button
                                    onClick={() => setConfirmAction(null)}
                                    className="flex-1 py-3 font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-full transition-colors"
                                >
                                    取消
                                </button>
                                <button
                                    onClick={confirmAction.onConfirm}
                                    className="flex-1 py-3 font-medium text-white rounded-full transition-all duration-200 bg-red-500 hover:bg-red-600"
                                >
                                    {confirmAction.confirmText || "確定"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
                {venuePanel && (() => {
                    const d = venuePanel.detail;
                    const vi = venuePanel.info;
                    const row0 = venuePanel.row;
                    const rej = vi.status === "rejected";
                    const tag = vi.status === "pending" ? ["審核中", "#fff4df", "#8a5300"] : rej ? ["已退回", "#fdecee", "#d4101b"] : ["已核准", "#e6f4ec", "#1f6f43"];
                    const dd = d ? d.booking_date : row0.item.start_date;
                    const dot = makeColorOf(spaces)(vi.space_id);
                    const kv = (k, v) => v ? (
                        <>
                            <dt className="text-slate-400">{k}</dt>
                            <dd className="text-slate-700 whitespace-pre-wrap break-words">{v}</dd>
                        </>
                    ) : null;
                    return (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                            <div className="bg-white w-full max-w-[520px] rounded-2xl shadow-hover-soft overflow-hidden animate-fade-in border border-slate-100">
                                <div className="flex gap-3.5 pt-5 pb-3 pl-5 pr-4">
                                    <div className="shrink-0 w-20 flex flex-col items-center gap-2.5">
                                        <div className="w-[72px] py-2 rounded-xl bg-[#f1f1f3] flex flex-col items-center justify-center leading-tight text-[#111]">
                                            <span className="text-[13px]">{+dd.slice(5, 7)}月</span>
                                            <b className="text-2xl font-bold">{+dd.slice(8, 10)}</b>
                                            <span className="text-[13px]">星期{WD[new Date(dd + "T00:00:00Z").getUTCDay()]}</span>
                                        </div>
                                        <span className="inline-flex items-center h-5 px-2 rounded-full text-xs font-medium whitespace-nowrap" style={{ background: tag[1], color: tag[2] }}>{tag[0]}</span>
                                    </div>
                                    <div className="flex-1 min-w-0 pl-3.5 border-l border-dashed border-zinc-300">
                                        <div className="flex items-start justify-between gap-2">
                                            <h3 className="text-lg font-semibold text-slate-900 break-words pt-1">{(d && d.title) || row0.item.title}</h3>
                                            <div className="shrink-0 flex gap-0.5 -mt-1 -mr-1.5">
                                                {!rej && (
                                                    <button type="button" title="編輯" aria-label="編輯" onClick={() => {
                                                        if (!d) return showMessage("error", "讀取預約資料失敗，請稍後再試");
                                                        const p = venuePanel;
                                                        setVenuePanel(null);
                                                        beginVenueSet(p.row, d, p, true);
                                                    }} className="w-9 h-9 rounded-full inline-flex items-center justify-center text-slate-500 hover:bg-slate-100">
                                                        <Pencil size={18} />
                                                    </button>
                                                )}
                                                {!rej && (
                                                    <button type="button" title="刪除" aria-label="刪除" onClick={() => deleteVenue(venuePanel.row)} className="w-9 h-9 rounded-full inline-flex items-center justify-center text-slate-500 hover:bg-slate-100">
                                                        <Trash2 size={18} />
                                                    </button>
                                                )}
                                                <button type="button" title="關閉" aria-label="關閉" onClick={() => setVenuePanel(null)} className="w-9 h-9 rounded-full inline-flex items-center justify-center text-slate-500 hover:bg-slate-100">
                                                    <X size={18} />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-x-3.5 gap-y-1 mt-1 mb-2 text-[13px] text-slate-500">
                                            <span className="inline-flex items-center gap-1.5">
                                                <i className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ background: dot }} />
                                                {vi.space_name}
                                            </span>
                                            {d && <span>{hhmm(d.start_time)}–{hhmm(d.end_time)}</span>}
                                        </div>
                                        <dl className="grid gap-x-2 gap-y-1 text-[13px]" style={{ gridTemplateColumns: "72px 1fr" }}>
                                            {d && kv("聯絡人", d.contact_name)}
                                            {d && kv("借用單位", d.org_unit)}
                                            {d && kv("聯絡電話", d.contact_phone)}
                                            {d && kv("備註", d.note)}
                                            {rej && kv("審查說明", (d && d.review_note) || vi.review_note || "（沒有填寫）")}
                                        </dl>
                                    </div>
                                </div>
                                {rej && (
                                    <div className="px-5 pb-5 pt-1 flex">
                                        <button type="button" onClick={() => {
                                            const p = venuePanel;
                                            setVenuePanel(null);
                                            if (p.row.item.start_date !== p.row.item.end_date) return showMessage("error", "場地預約限單日");
                                            if (p.row.item.start_date < today) return showMessage("error", "已過去的工作不能預約場地");
                                            beginVenueSet(p.row, d, p, false);
                                        }} className="flex-1 h-11 font-medium text-white rounded-full bg-[#0070d5] hover:bg-[#005cb0] transition-colors">
                                            {"重新預約"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })()}
                {venueDlg && (() => {
                    const vd = venueDlg;
                    const it = vd.row && vd.row.item;
                    const dt = vd.detail;
                    const cur = vd.cur;
                    let props;
                    if (vd.kind === "edit") {
                        props = {
                            editing: {
                                id: dt.id,
                                space_id: dt.space_id,
                                title: dt.title,
                                booking_date: dt.booking_date,
                                start_time: dt.start_time,
                                end_time: dt.end_time,
                                contact_name: dt.contact_name,
                                org_unit: dt.org_unit,
                                contact_phone: dt.contact_phone,
                                note: dt.note
                            }
                        };
                    } else if (vd.kind === "new") {
                        const st = hhmm(it.start_time);
                        const en = hhmm(it.end_time);
                        const dur = st && en ? toMin(en) - toMin(st) : 0;
                        props = {
                            initialTitle: it.title,
                            initialDate: it.start_date,
                            initialStart: st || void 0,
                            initialDuration: dur > 0 ? dur : void 0,
                            initialSpaceId: dt ? dt.space_id : void 0,
                            initialOrg: dt ? dt.org_unit || "" : "",
                            initialPhone: dt ? dt.contact_phone || "" : "",
                            initialNote: dt ? dt.note || "" : "",
                            defaultContact: dt && dt.contact_name || myPerson && myPerson.name || ""
                        };
                    } else {
                        props = {
                            initialTitle: vd.title,
                            initialDate: vd.date,
                            initialStart: vd.start,
                            initialDuration: vd.duration,
                            initialSpaceId: cur ? cur.space_id : void 0,
                            initialOrg: cur ? cur.org_unit || "" : "",
                            initialPhone: cur ? cur.contact_phone || "" : "",
                            initialNote: cur ? cur.note || "" : "",
                            defaultContact: cur && cur.contact_name || myPerson && myPerson.name || ""
                        };
                    }
                    return (
                        <div className="tbc-venue" style={{ height: 0, display: "block", background: "transparent", overflow: "visible" }}>
                            <BookingDialog
                                key={vd.kind + (it ? it.id : "")}
                                api={venueApi}
                                spaces={spaces}
                                noRepeat
                                {...props}
                                notify={() => {}}
                                onSaved={() => {}}
                                onClose={closeVenueDlg}
                            />
                        </div>
                    );
                })()}
            </div>
        </div>
    );
};
export default WorkLog;

