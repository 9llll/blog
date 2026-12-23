/**
 * 给所有文章分配稳定的数字编号（从 500 起），并统一「密码获取方式」说明。
 *
 * 用法：node scripts/assign-post-no.mjs [输出映射表路径]
 * 也导出 assignPostNo()，在 astro.config.mjs 启动时自动调用：
 * 以后新发文章（含 Pages CMS 新建、`npm run new-post` 新建）无需手填 postNo，
 * 构建前会自动补齐编号与 downloadHint，公众号引导与密码弹框直接可用。
 *
 * 口径：
 *  - 排序 = published 升序（最早的一篇 500）+ 同日按 slug 字母序，稳定可复现；
 *  - 已写在 frontmatter 里的 postNo 一律保留（公众号关键词一旦配置就不能漂移），
 *    只给缺编号的新文章分配当前最小的空闲编号；
 *  - downloadHint 统一为「关注公众号，回复编号 N 获取下载密码」，
 *    旧文案（邮箱 / 站内信之类）会被覆盖，避免读者被指向过期渠道；
 *  - 输出「编号 → 文章 / 访问密码」映射表，供公众号自动回复配置使用。
 *    映射表写到参数指定的路径（默认 .workbuddy/post-no-map.json），不进站点产物。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseDownloadText } from "../src/plugins/remark-frontmatter-downloads.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const POSTS = path.join(ROOT, "src/content/posts");
const START_NO = 500;

function splitFrontmatter(text) {
	const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
	return m ? { fm: m[1], body: text.slice(m[0].length), eol: text.includes("\r\n") ? "\r\n" : "\n" } : null;
}

function field(fm, key) {
	const m = fm.match(new RegExp(`^${key}:\\s*(.*)$`, "m"));
	return m ? m[1].trim().replace(/^["']|["']$/g, "") : "";
}

/**
 * 扫描全部文章，给缺少 postNo 的文章分配空闲编号并写回 frontmatter。
 * @param {{ out?: string, quiet?: boolean }} [options]
 * @returns {Array<{no:number,slug:string,title:string,published:string,passwords:string[],hint:string}>}
 */
export function assignPostNo(options = {}) {
	const out = path.resolve(options.out ?? path.join(ROOT, ".workbuddy/post-no-map.json"));
	const quiet = Boolean(options.quiet);

	const files = fs
		.readdirSync(POSTS)
		.filter((f) => f.endsWith(".md"))
		.sort();

	const posts = files.map((file) => {
		const full = path.join(POSTS, file);
		const text = fs.readFileSync(full, "utf8");
		const parts = splitFrontmatter(text);
		if (!parts) throw new Error(`frontmatter 解析失败: ${file}`);
		const fm = parts.fm;
		const title = field(fm, "title");
		const published = field(fm, "published");
		const rawNo = Number(field(fm, "postNo"));
		const no = Number.isInteger(rawNo) && rawNo >= START_NO ? rawNo : null;
		// downloadLinks 可能是单行值、折叠多行（续行缩进）或 |-/| 字面块。
		// 只取「本行 + 后续缩进行」，交给与构建期相同的 parseDownloadText 解析。
		const dlBlock = fm.match(/^downloadLinks:[ \t]*([^\r\n]*(?:\r?\n[ \t]+[^\r\n]*)*)/m);
		let dlText = "";
		if (dlBlock) {
			const lines = dlBlock[1].split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
			if (/^[|>][-+]?$/.test(lines[0] ?? "")) lines.shift();
			dlText = lines.join("\n");
		}
		const passwords = parseDownloadText(dlText)
			.map((a) => a.password)
			.filter(Boolean);
		return { file, full, text, parts, fm, title, published, no, passwords, slug: file.replace(/\.md$/, "") };
	});

	posts.sort((a, b) => {
		const d = String(a.published).localeCompare(String(b.published), "en");
		return d || a.slug.localeCompare(b.slug, "en");
	});

	const used = new Set(posts.map((p) => p.no).filter(Boolean));
	let next = START_NO;
	for (const p of posts) {
		if (p.no) continue;
		while (used.has(next)) next += 1;
		p.no = next;
		used.add(next);
	}

	const hintFor = (no) => `关注公众号，回复编号 ${no} 获取下载密码`;

	for (const p of posts) {
		let fm = p.fm;
		const noLine = `postNo: ${p.no}`;
		const hintLine = `downloadHint: ${hintFor(p.no)}`;

		if (/^postNo:/m.test(fm)) fm = fm.replace(/^postNo:.*$/m, noLine);
		else fm = fm.replace(/^(title:.*)$/m, `$1\n${noLine}`);

		if (/^downloadHint:/m.test(fm)) fm = fm.replace(/^downloadHint:.*$/m, hintLine);
		else fm = fm.replace(/^(postNo:.*)$/m, `$1\n${hintLine}`);

		if (fm !== p.fm) {
			// 直接按原文本拼装，避免换行风格漂移
			const start = p.text.indexOf(p.parts.fm);
			const head = p.text.slice(0, start);
			const tail = p.text.slice(start + p.parts.fm.length);
			fs.writeFileSync(p.full, head + fm + tail, "utf8");
		}
	}

	const map = posts.map((p) => ({
		no: p.no,
		slug: p.slug,
		title: p.title,
		published: p.published,
		passwords: p.passwords,
		hint: hintFor(p.no),
	}));

	fs.mkdirSync(path.dirname(out), { recursive: true });
	fs.writeFileSync(out, `${JSON.stringify(map, null, 2)}\n`, "utf8");

	if (!quiet) {
		console.log(`共 ${map.length} 篇，编号 ${Math.min(...map.map((m) => m.no))}–${Math.max(...map.map((m) => m.no))}`);
		for (const m of map) {
			console.log(`${m.no}  ${m.slug.padEnd(20)} ${m.passwords.length ? `密码=${m.passwords.join(",")}` : "无访问密码"}  ${m.title.slice(0, 30)}`);
		}
		console.log(`映射表: ${out}`);
	}
	return map;
}

const isDirectRun = (() => {
	const entry = process.argv[1];
	if (!entry) return false;
	try {
		return import.meta.url === pathToFileURL(path.resolve(entry)).href;
	} catch {
		return false;
	}
})();

if (isDirectRun) {
	assignPostNo(process.argv[2] ? { out: process.argv[2] } : {});
}
