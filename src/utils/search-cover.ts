/**
 * 搜索页封面图索引。
 *
 * 搜索结果是客户端渲染的，不能用 <Image> 组件；而 CMS 上传的封面是相对路径
 * （如 images/yjd/3uiyj1.avif），它们在 src/content/posts 下，构建后才变成
 * /_astro/xxx.avif。直接把原路径丢给 <img> 就是 404，页面上表现为永久转圈。
 *
 * 这里在构建期把所有内容图片收成 ImageMetadata 表，供 search.astro 解析。
 * key 相对本文件：`../content/posts/<文章目录>/<文件名>.avif`。
 */
export const rootCoverModules: Record<string, ImageMetadata> = import.meta.glob(
	"../content/posts/**/*.{avif,webp,png,jpg,jpeg}",
	{ eager: true, import: "default" },
);
