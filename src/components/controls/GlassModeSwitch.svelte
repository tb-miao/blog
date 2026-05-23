<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { onMount } from "svelte";
import DropdownItem from "@/components/common/DropdownItem.svelte";
import DropdownPanel from "@/components/common/DropdownPanel.svelte";
import Icon from "@/components/common/Icon.svelte";
import {
	applyGlassModeToDocument,
	getStoredGlassMode,
	setGlassMode,
} from "@/utils/setting-utils";

let enabled = $state(false);

function toggleGlassMode() {
	enabled = !enabled;
	setGlassMode(enabled);
}

onMount(() => {
	// 立即获取并设置状态
	const stored = getStoredGlassMode();
	enabled = stored;

	// 监听玻璃态模式变化事件
	const handleGlassModeChange = (e: CustomEvent) => {
		enabled = e.detail.enabled;
	};

	window.addEventListener("glassModeChange", handleGlassModeChange as EventListener);

	// 清理函数
	return () => {
		window.removeEventListener("glassModeChange", handleGlassModeChange as EventListener);
	};
});
</script>

<div class="relative z-50">
    <button aria-label={i18n(I18nKey.glassMode)} class="relative btn-plain scale-animation rounded-lg h-11 w-11 active:scale-90" id="glass-mode-switch">
        <div class="absolute inset-0 flex items-center justify-center">
            <Icon icon={enabled ? "material-symbols:blur-on" : "material-symbols:blur-off"} class="text-[1.25rem]"></Icon>
        </div>
    </button>
    <div id="glass-mode-panel" class="absolute transition float-panel-closed top-11 -right-2 pt-5 z-50" role="menu" aria-labelledby="glass-mode-switch">
        <DropdownPanel>
            <DropdownItem
                role="menuitem"
                isActive={enabled}
                isLast={true}
                onclick={() => toggleGlassMode()}
            >
                <Icon icon={enabled ? "material-symbols:check" : "material-symbols:close"} class="text-[1.25rem] mr-3"></Icon>
                {enabled ? i18n(I18nKey.glassModeEnabled) : i18n(I18nKey.glassModeDisabled)}
            </DropdownItem>
        </DropdownPanel>
    </div>
</div>
