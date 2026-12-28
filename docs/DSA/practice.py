# Sum up to N number
# sum = 0
# for i in range(1, 11):
#     sum += i
# print(sum)

# find the smallest number in an array
array = [12,34,61,83,123]
smallest = array[0]
for number in array[1:]:
    if number < smallest:
        smallest = number

print(smallest)

# find the largest number in an array
array = [12,34,61,83,123]
largest = array[0]
for number in array[1:]:
    if number > largest:
        largest = number

print(largest)