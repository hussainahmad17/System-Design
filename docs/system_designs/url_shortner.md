System Desing for URL Shortner

To design a system, First we need to go through these points:

1. Features (functional and non-functional requirements)
2. Storage Estimation (RAM, CPU requirements)
3. Design Goal(CAP)
4. HLD

# Features (functional and non-functional requirements)

For functional requirements:
1. Shorten the long URLs.
2. Redirections.
3. Expiry.

For Non-functional requirements:
1. High Availabilty.
2. Low Latency.
3. Security.


# Storage Estimation (RAM, CPU requirements)

# Requirements:

1. 1 million write requests every month.
2. 100 million read requests every month.
3. 100:1 read/wreite ratio.
4. 10 years expiry.

According to these requirements, we'll calculate the storage, like Local Disk storage, and RAM

# For local Disk Storage:

- Total requests in 10 years = 1M * 12(months) * 10(years) = 120 million requests
- Every request contains space = 500 bytes
- Total space required in 10 years = 120 million requests * 500 = 60 GB (space)

# So, we need 60 GB space to store the total urls for 10 years.

# For RAM Storage:

We need RAM to cache the read requests for faster lookup.

- First we'll calculate the total number of read queries per second.
- 100M read requests in one month.
- 39 read requests in one second.
- 3.3M read reques in one day.

We want to cache 25% of the read request for the day. so, 
- 833,333.25 requests need to be in RAM for the day.
- 833,333.25 * 500 = 0.4 GB RAM

# So, we requried about 0.5 GB RAM to cache 25% of total requests.