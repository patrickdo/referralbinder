// --- 1. List.js Setup ---
const options = {
	valueNames: ["bodyregionTD", "procedureTD", "reasonTD", "CPTTD", "reasonSearch", "cptSearch"],
	searchColumns: ["bodyregionTD", "procedureTD", "reasonSearch", "cptSearch"],
	page: 2000,
};

const protocolList = new List("protocolDIV", options);

// Toggle "No results found" banner
protocolList.on("updated", (list) => {
	const noResultElem = document.querySelector(".no-result");
	if (!noResultElem) return;

	const hasNoMatches = list.searched && list.matchingItems.length === 0;
	noResultElem.style.display = hasNoMatches ? "table-row-group" : "none";
});

// Helper to highlight text nodes without touching HTML tags like <br>
function highlightTextNodes(cell, regex) {
	const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT, null);
	const textNodes = [];
	let node;

	while ((node = walker.nextNode())) {
		if (regex.test(node.nodeValue)) {
			textNodes.push(node);
		}
		regex.lastIndex = 0;
	}

	textNodes.forEach((textNode) => {
		const fragment = document.createDocumentFragment();
		const parts = textNode.nodeValue.split(regex);

		parts.forEach((part) => {
			if (!part) return;
			if (regex.test(part)) {
				const mark = document.createElement("mark");
				mark.className = "highlight";
				mark.textContent = part;
				fragment.appendChild(mark);
			} else {
				fragment.appendChild(document.createTextNode(part));
			}
			regex.lastIndex = 0;
		});

		textNode.parentNode.replaceChild(fragment, textNode);
	});
}

// Search match highlighter
protocolList.on("searchComplete", (list) => {
	const searchInput = document.querySelector("#protocolDIV .search");
	const query = searchInput ? searchInput.value.trim() : "";

	// Reset previous highlights back to original HTML
	document.querySelectorAll("#protocolDIV table tbody td").forEach((cell) => {
		if (cell.dataset.originalHtml) {
			cell.innerHTML = cell.dataset.originalHtml;
			delete cell.dataset.originalHtml;
		}
	});

	if (!query) return;

	const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const regex = new RegExp(`(${escapedQuery})`, "gi");

	list.matchingItems.forEach((item) => {
		const targetCells = item.elm.querySelectorAll(".bodyregionTD, .procedureTD, .reasonTD, .CPTTD");

		targetCells.forEach((cell) => {
			if (regex.test(cell.textContent)) {
				regex.lastIndex = 0;
				cell.dataset.originalHtml = cell.innerHTML;
				highlightTextNodes(cell, regex);
			}
			regex.lastIndex = 0;
		});
	});
});

// --- 2. Helper Functions ---
const stripHtmlBreaks = (str = "") =>
	str
		.replace(/<br\s*\/?>/gi, " ")
		.replace(/\s+/g, " ")
		.trim();

const CSVtoArray = (data, delimiter = ";", omitFirstRow = false) =>
	data
		.slice(omitFirstRow ? data.indexOf("\n") + 1 : 0)
		.split("\n")
		.map((v) => v.split(delimiter));

function addProtocolsToList(data) {
	const itemsToAdd = data
		.filter((row) => row.length >= 4 && row[0].trim() !== "")
		.map((row) => ({
			bodyregionTD: row[0],
			procedureTD: row[1],
			reasonTD: row[2],
			CPTTD: row[3],
			reasonSearch: stripHtmlBreaks(row[2]),
			cptSearch: stripHtmlBreaks(row[3]),
		}));

	const addedItems = protocolList.add(itemsToAdd);

	// Force HTML rendering on columns that contain <br>
	addedItems.forEach((item) => {
		const vals = item.values();
		const reasonCell = item.elm.querySelector(".reasonTD");
		const cptCell = item.elm.querySelector(".CPTTD");
		if (reasonCell) reasonCell.innerHTML = vals.reasonTD;
		if (cptCell) cptCell.innerHTML = vals.CPTTD;
	});
}

// --- 3. Main Data Fetch ---
async function loadProtocols() {
	try {
		const response = await fetch("DHAI_Referral_Guide.csv");
		if (!response.ok) {
			throw new Error(`Failed to fetch CSV. Status: ${response.status}`);
		}

		const rawCSVText = await response.text();
		const csvData = CSVtoArray(rawCSVText);

		// Remove the first two rows (headers)
		csvData.splice(0, 2);

		addProtocolsToList(csvData);

		// Remove the placeholder "Loading..." entry
		protocolList.remove("bodyregionTD", "");
	} catch (error) {
		console.error("Error loading protocol list:", error);
	}
}

// --- 4. Initialize ---
loadProtocols();
