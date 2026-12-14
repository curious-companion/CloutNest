import axios from "axios";

export async function getGoogleTrendsData(keyword: string, geo="IN") {
    const url = `https://trends.google.com/trends/api/explore`;

    const res = await axios.get(`${process.env.PYTHON_TRENDS_API}/trends?keyword=${keyword}&region=${geo}`);
    return res.data;
}