import identity from "../data/projects/hexly-ai.json";
import { assetUrl } from "../model/assets";

export const BrandMark = ({ size = 36 }: { size?: number } = {}) => (
	<img
		className="brand-mark"
		src={assetUrl(
			`${identity.family.root}/transparent-${size > 64 ? 512 : 128}.png`,
		)}
		alt=""
		width={size}
		height={size}
		aria-hidden="true"
	/>
);

export const BrandWordmark = () => (
	<span>
		hexly<span className="brand-dot">.</span>
		<span className="brand-domain">ai</span>
	</span>
);
