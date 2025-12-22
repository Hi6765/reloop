// Fetch weather data for a given location
export async function fetchWeather(location: string): Promise<string> {
  try {
    const res = await fetch(
      `https://api.weatherapi.com/v1/current.json?key=0e5b7b8e45a64d5f9a5b7e8e45a64d5f&q=${encodeURIComponent(location)}&aqi=no`
    );
    
    if (!res.ok) {
      // Fallback to free tier endpoint (limited)
      return `Unable to fetch weather for ${location}. Please try again.`;
    }
    
    const data = await res.json();
    return `Weather in ${data.location.name}, ${data.location.country}: ${data.current.condition.text}, Temperature: ${data.current.temp_c}°C (${data.current.temp_f}°F), Humidity: ${data.current.humidity}%`;
  } catch (err) {
    console.error("Weather fetch error:", err);
    return `Unable to fetch weather data. Please try again later.`;
  }
}

// Fetch current time in any country/timezone
export async function fetchTime(location: string): Promise<string> {
  try {
    const res = await fetch(`https://worldtimeapi.org/api/timezone`);
    const timezones: string[] = await res.json();
    
    // Find matching timezone
    const matchingTz = timezones.find(tz => 
      tz.toLowerCase().includes(location.toLowerCase())
    );
    
    if (!matchingTz) {
      return `Could not find timezone for "${location}". Try a location like "America/New_York" or "Europe/London"`;
    }
    
    const timeRes = await fetch(`https://worldtimeapi.org/api/timezone/${matchingTz}`);
    const timeData = await timeRes.json();
    
    const dateTime = new Date(timeData.datetime);
    return `Current time in ${matchingTz}: ${dateTime.toLocaleString()}`;
  } catch (err) {
    console.error("Time fetch error:", err);
    return `Unable to fetch time data. Please try again later.`;
  }
}

// Detect if user is asking for weather or time
export function detectRealWorldQuery(content: string): { type: 'weather' | 'time' | null; location: string | null } {
  const lowerContent = content.toLowerCase();
  
  // Weather detection
  if (/(what's the weather|weather in|what is the weather|how is the weather|temperature|rain|snow|forecast)/i.test(content)) {
    const match = content.match(/(?:weather|rain|snow|temperature|forecast)\s+(?:in|at|for)\s+([^.?,!]+)/i);
    if (match) {
      return { type: 'weather', location: match[1].trim() };
    }
    return { type: 'weather', location: 'current location' };
  }
  
  // Time detection
  if (/(what time|current time|what is the time|time in|tell me the time)/i.test(content)) {
    const match = content.match(/(?:time|clock)\s+(?:in|at|for)\s+([^.?,!]+)/i);
    if (match) {
      return { type: 'time', location: match[1].trim() };
    }
    return { type: 'time', location: null };
  }
  
  return { type: null, location: null };
}
